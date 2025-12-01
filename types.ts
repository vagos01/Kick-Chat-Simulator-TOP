export interface Streamer {
  id: string;
  username: string;
  url: string;
  avatar?: string;
  status?: 'valid' | 'invalid' | 'unknown';
  verified?: boolean;
  
  // New Profiling Fields
  gender?: 'Male' | 'Female' | 'Unknown';
  language?: string; // e.g., "English", "French", "Moroccan Darija"
  region?: string; // e.g., "North Africa", "Europe", "Middle East"
  category?: string; // e.g., "Just Chatting", "Slots & Casino"
  
  // New Rotation Logic
  lastGeneratedDate?: number; // Timestamp
}

export interface ChatMessage {
  id: string;
  text: string;
  timestamp: string; // ISO string for sorting if needed
}

export interface GeneratedChat {
  streamerId: string;
  messages: ChatMessage[];
  lastUpdated: number;
}