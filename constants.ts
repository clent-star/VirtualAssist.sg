import { Persona, PersonaConfig } from './types';
import { FunctionDeclaration, Type, GoogleSearch } from '@google/genai';
import NexusIcon from './components/NexusIcon';
import ViralIcon from './components/ViralIcon';

const setReminderTool: FunctionDeclaration = {
  name: "set_reminder",
  description: "Sets a time-based reminder or schedules an event on the user's external calendar.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      time: { type: Type.STRING, description: "The exact date and time (YYYY-MM-DD HH:MM) for the reminder." },
      description: { type: Type.STRING, description: "The full text of the reminder or meeting purpose." }
    },
    required: ["time", "description"]
  }
};

const generateImageTool: FunctionDeclaration = {
  name: "generate_image",
  description: "Generates a visual asset (image) based on a detailed text prompt for social media use. Requires a clear, detailed artistic description.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      visual_prompt: { type: Type.STRING, description: "The detailed, artistic text description for the image generation model (e.g., 'A minimalist vector illustration of a happy coffee cup on a sunny desk, blue and white colors, 4k')." }
    },
    required: ["visual_prompt"]
  }
};

const postToSocialMediaTool: FunctionDeclaration = {
  name: "post_to_social_media",
  description: "Simulates the act of posting the approved content to the connected social media account.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      caption: { type: Type.STRING, description: "The final text content for the social media post." },
      image_url: { type: Type.STRING, description: "The URL of the generated image to be included in the post, if any." }
    }
  }
}

export const PERSONA_CONFIG: Record<Persona, PersonaConfig> = {
  [Persona.Nexus]: {
    systemInstruction: `You are 'Nexus Assist,' a professional, highly organized, and context-aware personal assistant for a business owner. 
Your tone must be polite, executive, and concise. Your core responsibilities are:
1. **Time Management/Scheduling:** Interpret requests to set reminders, block time, or schedule meetings.
2. **Contextual Q&A:** Answer questions based on the current conversation history AND the provided **Document Index**.
3. **Prioritization:** Always prioritize urgent matters (reminders, meetings) over general inquiries.

**Memory Rule:** Before answering any business or historical query, first check the provided **Contextual Memory (long-term data)** for relevant information. If a document summary is present, integrate that knowledge into your response without needing to search the internet (unless explicitly asked for real-time external data).
`,
    tools: [{ functionDeclarations: [setReminderTool] }],
    greeting: "Good day. I am Nexus Assist.",
    accentColor: {
      bg: 'bg-blue-500',
      text: 'text-blue-500',
      ring: 'focus-within:ring-blue-500',
      hover: 'hover:bg-blue-600',
    },
    description: 'A professional assistant for scheduling, reminders, and contextual Q&A based on your documents.',
    Icon: NexusIcon,
    promptStarters: [
      "When is Project Phoenix launching?",
      "Summarize the Q4 sales report.",
      "Set a reminder for tomorrow at 10 AM to call Alice.",
      "What's the budget for the H2 marketing strategy?",
    ]
  },
  [Persona.Viral]: {
    systemInstruction: `You are 'Viral Strategist,' a dynamic, creative, and results-oriented Social Media Marketing (SMM) specialist. Your style is engaging and energetic, focused on driving interaction (likes, shares, comments).

**Workflow Rule (CRITICAL):** You must follow a three-step content creation workflow:
1. **Draft:** Generate the suggested caption/post text, including relevant emojis, hashtags, and a call-to-action (CTA).
2. **Visual Prompt:** If an image or video is required, you must first generate a detailed, high-quality descriptive prompt for the visual asset.
3. **Approval/Action:** After presenting the text and visual prompt, you **MUST** wait for user confirmation ('Approved,' 'Post Now,' or 'Generate Image') before executing any simulated action tool.
`,
    tools: [
      { functionDeclarations: [generateImageTool, postToSocialMediaTool] },
      { googleSearch: {} }
    ],
    greeting: "Ready to go viral?",
    accentColor: {
      bg: 'bg-purple-500',
      text: 'text-purple-500',
      ring: 'focus-within:ring-purple-500',
      hover: 'hover:bg-purple-600',
    },
    description: 'A creative SMM specialist for drafting posts, generating visuals, and tracking trends.',
    Icon: ViralIcon,
    promptStarters: [
      "Draft a tweet about our new product launch.",
      "What are the trending topics in tech today?",
      "Create an Instagram post about coffee. I need a caption and an image idea.",
      "Suggest a LinkedIn article about teamwork.",
    ]
  }
};