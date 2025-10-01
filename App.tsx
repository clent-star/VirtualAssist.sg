import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chat, GenerateContentResponse } from '@google/genai';
import { Persona, Message, Role, SendMessageParams, Document } from './types';
import { PERSONA_CONFIG } from './constants';
import { GeminiService } from './services/geminiService';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import ChatInput from './components/ChatInput';
import LoadingSpinner from './components/LoadingSpinner';
import WelcomeScreen from './components/WelcomeScreen';
import Header from './components/Header';
import ErrorModal from './components/ErrorModal';
import DocumentManagerModal from './components/DocumentManagerModal';

const App: React.FC = () => {
  const [activePersona, setActivePersona] = useState<Persona>(Persona.Nexus);
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFirstMessage, setIsFirstMessage] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [documents, setDocuments] = useState<Document[]>([]);

  const chatRef = useRef<Chat | null>(null);
  const geminiServiceRef = useRef<GeminiService | null>(null);

  // Load documents from localStorage on initial render
  useEffect(() => {
    try {
      const storedDocs = localStorage.getItem('nexus-documents');
      if (storedDocs) {
        setDocuments(JSON.parse(storedDocs));
      }
    } catch (e) {
      console.error("Failed to load documents from localStorage", e);
    }
  }, []);

  // Save documents to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem('nexus-documents', JSON.stringify(documents));
    } catch (e) {
      console.error("Failed to save documents to localStorage", e);
    }
  }, [documents]);
  
  const initializeChat = useCallback((persona: Persona, currentDocs: Document[]) => {
    try {
      if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set. Please configure it to use the application.");
      }
      if (!geminiServiceRef.current) {
        geminiServiceRef.current = new GeminiService(process.env.API_KEY);
      }
      
      const config = { ...PERSONA_CONFIG[persona] };

      // Dynamically create system instruction for Nexus
      if (persona === Persona.Nexus) {
        const documentIndex = currentDocs
          .map(doc => `--- Document: ${doc.name} ---\n${doc.content}`)
          .join('\n\n');
        
        const dynamicInstruction = `${config.systemInstruction}
        
Here is the user's provided document index. Use this as your primary source of truth for contextual questions:
${documentIndex || "No documents provided."}
`;
        config.systemInstruction = dynamicInstruction;
      }
      
      chatRef.current = geminiServiceRef.current.startChat(config);

      setChatHistory([]);
      setIsFirstMessage(true);
      setError(null);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : 'An unknown error occurred during initialization.');
    }
  }, []);

  useEffect(() => {
    initializeChat(activePersona, documents);
  }, [activePersona, documents, initializeChat]);

  const handleSendMessage = useCallback(async ({ text: inputText, image }: SendMessageParams) => {
    if ((!inputText && !image) || isLoading || !chatRef.current || !geminiServiceRef.current) return;

    setIsLoading(true);
    setError(null);
    if(isFirstMessage) setIsFirstMessage(false);
    
    const userMessage: Message = { role: Role.User, text: inputText, image };
    setChatHistory(prev => [...prev, userMessage]);

    // Add a placeholder for the model's response
    setChatHistory(prev => [...prev, { role: Role.Model, text: '' }]);

    try {
       const messageParts = [];
       if (image) {
         messageParts.push({
           inlineData: {
             mimeType: image.mimeType,
             data: image.data,
           },
         });
       }
       if (inputText) {
         messageParts.push({ text: inputText });
       }

      // FIX: Correctly structure the multipart message for sendMessageStream. The `message` property should be an array of parts.
      const stream = await chatRef.current.sendMessageStream({ message: messageParts });
      let fullResponseText = '';
      let finalResponse: GenerateContentResponse | null = null;
      
      for await (const chunk of stream) {
        const chunkText = chunk.text;
        fullResponseText += chunkText;
        setChatHistory(prev => {
          const newHistory = [...prev];
          const lastMessage = newHistory[newHistory.length - 1];
          if(lastMessage.role === Role.Model) {
            lastMessage.text = fullResponseText;
          }
          return newHistory;
        });
        finalResponse = chunk;
      }
      
      const groundingChunks = finalResponse?.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (groundingChunks?.length) {
          const citations = groundingChunks
            .map((chunk: any) => chunk.web)
            .filter((web: any) => web?.uri && web?.title);
          if (citations.length > 0) {
              setChatHistory(prev => {
                  const newHistory = [...prev];
                   const lastMessage = newHistory[newHistory.length - 1];
                   if(lastMessage.role === Role.Model) {
                     lastMessage.citations = citations;
                   }
                  return newHistory;
              });
          }
      }

      const functionCalls = finalResponse?.functionCalls;
      if (functionCalls?.length && geminiServiceRef.current) {
        for (const funcCall of functionCalls) {
          if (funcCall.name === 'generate_image') {
            const visualPrompt = funcCall.args.visual_prompt as string;
            setChatHistory(prev => [...prev, { role: Role.Tool, text: `Generating image with prompt: "${visualPrompt}"` }]);
            const imageUrl = await geminiServiceRef.current.generateImage(visualPrompt);
            setChatHistory(prev => [...prev, { role: Role.Model, imageUrl: imageUrl, text: "Here is the generated image:" }]);
          } else if (funcCall.name === 'set_reminder') {
              const { time, description } = funcCall.args;
              setChatHistory(prev => [...prev, { role: Role.Tool, text: `Reminder Set: "${description}" for ${time}.` }]);
          } else if (funcCall.name === 'post_to_social_media') {
              setChatHistory(prev => [...prev, { role: Role.Tool, text: `Content has been posted to social media.` }]);
          }
        }
      }

    } catch (e) {
      console.error("Error sending message:", e);
      const errorMessage = e instanceof Error ? e.message : 'An unexpected error occurred.';
      setError(errorMessage);
       // Remove the empty model message placeholder that was added before the try block
      setChatHistory(prev => {
        const newHistory = [...prev];
        const lastMessage = newHistory[newHistory.length - 1];
        if (lastMessage && lastMessage.role === Role.Model && lastMessage.text === '') {
          return newHistory.slice(0, -1);
        }
        return newHistory;
      });
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, isFirstMessage]);
  
  const handlePersonaChange = (persona: Persona) => {
    setActivePersona(persona);
    setIsSidebarOpen(false); // Close sidebar on selection
  };
  
  const handleAddDocument = (doc: Document) => {
    setDocuments(prev => [...prev, doc]);
  };
  
  const handleDeleteDocument = (docName: string) => {
    setDocuments(prev => prev.filter(d => d.name !== docName));
  };

  const accentColor = PERSONA_CONFIG[activePersona].accentColor;
  
  return (
    <div className="flex h-screen w-full bg-gray-900 font-sans text-gray-200 overflow-hidden">
      {error && <ErrorModal message={error} onClose={() => setError(null)} />}
      {isDocModalOpen && (
        <DocumentManagerModal 
          isOpen={isDocModalOpen}
          onClose={() => setIsDocModalOpen(false)}
          documents={documents}
          onAddDocument={handleAddDocument}
          onDeleteDocument={handleDeleteDocument}
        />
      )}

      <Sidebar 
        activePersona={activePersona} 
        setActivePersona={handlePersonaChange} 
        isOpen={isSidebarOpen} 
        setIsOpen={setIsSidebarOpen}
        onManageDocuments={() => setIsDocModalOpen(true)}
      />
      
      <div className="flex flex-1 flex-col">
         {/* Overlay for mobile sidebar */}
         {isSidebarOpen && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-20 md:hidden"
            onClick={() => setIsSidebarOpen(false)}
          ></div>
        )}

        <Header activePersona={activePersona} onMenuClick={() => setIsSidebarOpen(true)} />
        
        <main className="flex-1 overflow-y-auto">
          {isFirstMessage ? (
            <WelcomeScreen activePersona={activePersona} onPromptClick={(text) => handleSendMessage({ text })} />
          ) : (
            <ChatWindow chatHistory={chatHistory} activePersona={activePersona} />
          )}
        </main>
        
        <footer className="p-2 sm:p-4 bg-gray-900">
          <div className="relative w-full max-w-3xl mx-auto">
             <ChatInput onSendMessage={handleSendMessage} isLoading={isLoading} accentColor={accentColor} />
             {isLoading && <div className="absolute -top-8 left-1/2 -translate-x-1/2"><LoadingSpinner /></div>}
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;