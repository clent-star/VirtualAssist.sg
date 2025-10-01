import { FunctionDeclaration, GoogleSearch } from '@google/genai';
import React from 'react';

// Extend Window interface for pdf.js
declare global {
  interface Window {
    pdfjsLib: any;
  }
}

export enum Persona {
  Nexus = 'nexus',
  Viral = 'viral',
}

export enum Role {
  User = 'user',
  Model = 'model',
  Tool = 'tool',
}

export interface Message {
  role: Role;
  text?: string;
  imageUrl?: string; // For model-generated images
  image?: { // For user-uploaded images
    data: string; // base64
    mimeType: string;
  };
  citations?: { uri: string; title: string }[];
}

export interface Document {
  name: string;
  content: string;
}

export interface PersonaConfig {
  systemInstruction: string;
  tools?: ({ functionDeclarations?: FunctionDeclaration[]; googleSearch?: GoogleSearch })[];
  greeting: string;
  accentColor: {
    bg: string; // e.g. 'bg-blue-500'
    text: string; // e.g. 'text-blue-500'
    ring: string; // e.g. 'focus-within:ring-blue-500'
    hover: string; // e.g. 'hover:bg-blue-600'
  };
  description: string;
  promptStarters: string[];
  Icon: React.FC<{ className?: string }>;
}

export interface SendMessageParams {
  text: string;
  image?: {
    data: string;
    mimeType: string;
  } | null;
}