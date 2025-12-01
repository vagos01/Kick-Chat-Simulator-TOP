import React, { useState, useEffect, useRef } from 'react';
import { STREAMERS } from './constants';
import { Streamer, GeneratedChat } from './types';
import StreamerSidebar from './components/StreamerSidebar';
import ChatInterface from './components/ChatInterface';
import LoginPage from './components/LoginPage';
import FollowPopup from './components/FollowPopup';
import { generateStreamerChat, analyzeStreamerProfile } from './services/geminiService';
import { Layout } from 'lucide-react';

const STORAGE_KEY = 'kick_simulator_streamers';
const AUTH_KEY = 'kick_simulator_auth_nulvo'; // Key to persist login state
const FALLBACK_AVATAR = "https://kick.com/favicon.ico";

// Helper to fetch metadata (avatar) via Microlink API
// Also validates if the link is accessible
const fetchStreamerMetadata = async (url: string): Promise<{ avatar?: string, valid: boolean }> => {
  try {
    const response = await fetch(`https://api.microlink.io?url=${encodeURIComponent(url)}&meta=true`);
    
    const data = await response.json();
    
    let avatar = undefined;
    if (data.status === 'success' && data.data) {
       // Prefer image, fall back to logo
       avatar = data.data.image?.url || data.data.logo?.url;
    } 
    
    if (!avatar) {
        avatar = FALLBACK_AVATAR;
    }
    
    return { avatar, valid: true };

  } catch (e) {
    console.error("Meta fetch failed", e);
    // Network error -> Assume valid to not annoy user, use fallback avatar
    return { avatar: FALLBACK_AVATAR, valid: true };
  }
};

const App: React.FC = () => {
  // --- AUTHENTICATION STATE ---
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  useEffect(() => {
    // Check local storage on mount
    const auth = localStorage.getItem(AUTH_KEY);
    if (auth === 'true') {
      setIsAuthenticated(true);
    }
    setIsAuthChecking(false);
  }, []);

  const handleLoginSuccess = () => {
    localStorage.setItem(AUTH_KEY, 'true');
    setIsAuthenticated(true);
    setShowWelcomeModal(true); // Show popup only on fresh login session/first time
  };

  // --- APP STATE ---

  // Initialize streamers from localStorage or constants
  const [streamers, setStreamers] = useState<Streamer[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Patch existing data to ensure structure
        return parsed.map((s: Streamer) => ({
            ...s,
            avatar: s.avatar || FALLBACK_AVATAR,
            status: s.status === 'invalid' ? 'unknown' : s.status,
            category: s.category || 'Just Chatting' // Default category if missing
        }));
      }
    } catch (e) {
      console.error("Failed to load streamers from local storage", e);
    }
    return STREAMERS.map(s => ({ ...s, category: 'Just Chatting' }));
  });

  const [selectedStreamer, setSelectedStreamer] = useState<Streamer | null>(null);
  // Store generated chats in a map: streamerId -> GeneratedChat
  const [generatedChats, setGeneratedChats] = useState<Record<string, GeneratedChat>>(() => {
    try {
        const saved = localStorage.getItem('kick_simulator_chats');
        if (saved) return JSON.parse(saved);
    } catch (e) { console.error("Failed to load chats", e); }
    return {};
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Bulk Avatar Detection State
  const [isDetectingAll, setIsDetectingAll] = useState(false);
  const stopDetectRef = useRef(false);

  // Initialize selected streamer from local storage
  useEffect(() => {
    if (streamers.length > 0 && !selectedStreamer) {
        try {
            const savedId = localStorage.getItem('kick_simulator_selected_id');
            if (savedId) {
                const found = streamers.find(s => s.id === savedId);
                if (found) {
                    setSelectedStreamer(found);
                    return;
                }
            }
        } catch (e) {}
        setSelectedStreamer(streamers[0]);
    }
  }, [streamers, selectedStreamer]);

  // Save streamers to local storage whenever the list changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(streamers));
  }, [streamers]);

  // Save generated chats to local storage
  useEffect(() => {
    localStorage.setItem('kick_simulator_chats', JSON.stringify(generatedChats));
  }, [generatedChats]);

  // Save selected streamer ID
  useEffect(() => {
    if (selectedStreamer) {
        localStorage.setItem('kick_simulator_selected_id', selectedStreamer.id);
    }
  }, [selectedStreamer]);

  const handleStreamerSelect = (streamer: Streamer) => {
    setSelectedStreamer(streamer);
  };

  const parseStreamerUrl = (urlInput: string) => {
      let url = urlInput.trim();
      if (!url) return null;
      
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = `https://${url}`;
      }

      let username = 'Unknown';
      try {
        const urlObj = new URL(url);
        const pathSegments = urlObj.pathname.replace(/\/$/, '').split('/').filter(Boolean);
        username = pathSegments.length > 0 ? pathSegments[pathSegments.length - 1] : 'Unknown';
      } catch (e) {
        const parts = url.split('/');
        username = parts[parts.length - 1] || 'Unknown';
      }
      return { url, username };
  };

  const handleAddStreamer = async (urlInput: string) => {
    const parsed = parseStreamerUrl(urlInput);
    if (!parsed) return;
    
    const newId = `custom-${Date.now()}`;
    
    // AI Guess Gender/Language/Verified/Region/Category
    const profile = await analyzeStreamerProfile(parsed.username);

    const newStreamer: Streamer = {
      id: newId,
      username: parsed.username,
      url: parsed.url,
      avatar: FALLBACK_AVATAR,
      status: 'unknown',
      gender: profile.gender,
      language: profile.language,
      verified: profile.verified,
      region: profile.region,
      category: profile.category
    };
    
    setStreamers(prev => [newStreamer, ...prev]);
    setSelectedStreamer(newStreamer);
  };

  const handleEditStreamer = (id: string, updates: Partial<Streamer>) => {
     setStreamers(prev => prev.map(s => {
        if (s.id === id) {
            let newUsername = s.username;
            let newStatus = s.status;

            if (updates.url && updates.url !== s.url && !updates.username) {
                 const parsed = parseStreamerUrl(updates.url);
                 if (parsed) newUsername = parsed.username;
                 newStatus = 'unknown'; 
            }
            if (updates.username) newUsername = updates.username;

            return {
                ...s,
                ...updates,
                username: newUsername,
                status: updates.status || newStatus
            };
        }
        return s;
     }));

     if (selectedStreamer?.id === id) {
         setSelectedStreamer(prev => {
             if (!prev) return null;
             let newUsername = updates.username || prev.username;
             let newStatus = prev.status;
             if (updates.url && updates.url !== prev.url && !updates.username) {
                 const parsed = parseStreamerUrl(updates.url);
                 if (parsed) newUsername = parsed.username;
                 newStatus = 'unknown';
             }
             return { ...prev, ...updates, username: newUsername, status: updates.status || newStatus };
         });
     }
  };

  const handleSyncStreamer = async (id: string) => {
    const streamer = streamers.find(s => s.id === id);
    if (!streamer || !streamer.url) return;

    try {
        const meta = await fetchStreamerMetadata(streamer.url);
        // Refresh profile analysis (Gender/Language/Verified/Region/Category) too
        const profile = await analyzeStreamerProfile(streamer.username);

        setStreamers(prev => prev.map(s => {
            if (s.id === id) {
                return {
                    ...s,
                    avatar: meta.avatar || s.avatar, 
                    status: meta.valid ? 'valid' : 'invalid',
                    gender: profile.gender,
                    language: profile.language,
                    verified: profile.verified,
                    region: profile.region,
                    category: profile.category
                };
            }
            return s;
        }));

        if (selectedStreamer?.id === id) {
            setSelectedStreamer(prev => {
                if(!prev) return null;
                return {
                    ...prev,
                    avatar: meta.avatar || prev.avatar,
                    status: meta.valid ? 'valid' : 'invalid',
                    gender: profile.gender,
                    language: profile.language,
                    verified: profile.verified,
                    region: profile.region,
                    category: profile.category
                };
            });
        }
    } catch (e) {
        console.error("Sync failed", e);
    }
  };

  const handleDeleteStreamer = (streamerId: string) => {
    setStreamers(prev => prev.filter(s => s.id !== streamerId));
    setGeneratedChats(prev => {
        const next = { ...prev };
        delete next[streamerId];
        return next;
    });
    if (selectedStreamer?.id === streamerId) {
        setSelectedStreamer(null);
    }
  };

  // mode = 'silent' prevents the confirmation dialog if everything looks good
  const handleAutoDetectAllAvatars = async (mode?: any) => {
    const isSilent = mode === 'silent';

    if (isDetectingAll) {
        // If interactive button click while running, stop it.
        // If silent (auto-run), don't stop existing run.
        if (!isSilent) {
            stopDetectRef.current = true;
            setIsDetectingAll(false);
        }
        return;
    }

    stopDetectRef.current = false;
    
    // Target streamers who need profile fixing (avatar, status, OR language detection, OR category)
    let targets = streamers.filter(s => 
        s.avatar === FALLBACK_AVATAR || 
        s.status === 'unknown' || 
        s.status === 'invalid' ||
        !s.language || s.language === 'Mixed' ||
        !s.category // Check if category is missing
    );
    
    if (targets.length === 0) {
        if (isSilent) return; // Exit silently if auto-triggered and nothing to do

        if (window.confirm("All profiles look good. Force re-scan everything (Profile Pics, Verified Badges, Genders, Dialects, Categories)?")) {
            targets = [...streamers];
        } else {
            return;
        }
    }

    setIsDetectingAll(true);

    for (const streamer of targets) {
        if (stopDetectRef.current) break;

        try {
            const meta = await fetchStreamerMetadata(streamer.url);
            const profile = await analyzeStreamerProfile(streamer.username);
            const newStatus = meta.valid ? 'valid' : 'invalid';
            
            setStreamers(prev => prev.map(s => 
                s.id === streamer.id ? { 
                    ...s, 
                    avatar: meta.avatar || s.avatar,
                    status: newStatus,
                    gender: profile.gender,
                    language: profile.language,
                    verified: profile.verified,
                    region: profile.region,
                    category: profile.category
                } : s
            ));

        } catch (e) {
            console.error(`Skipping ${streamer.username}`);
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    setIsDetectingAll(false);
    stopDetectRef.current = false;
  };

  const handleGenerateChat = async (force: boolean = false) => {
    if (!selectedStreamer || isGenerating) return;

    // 7-DAY ROTATION LOGIC
    if (!force) {
        // Check if we have a valid cache that is less than 7 days old
        const existingChat = generatedChats[selectedStreamer.id];
        const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
        
        if (existingChat && (Date.now() - existingChat.lastUpdated < SEVEN_DAYS_MS)) {
            const daysLeft = Math.ceil((SEVEN_DAYS_MS - (Date.now() - existingChat.lastUpdated)) / (1000 * 60 * 60 * 24));
            if (!window.confirm(`Existing chat is fresh (${daysLeft} days until rotation). Force new generation?`)) {
                return; // Use existing
            }
        }
    }

    setIsGenerating(true);
    try {
      const messages = await generateStreamerChat(selectedStreamer);
      
      setGeneratedChats(prev => ({
        ...prev,
        [selectedStreamer.id]: {
          streamerId: selectedStreamer.id,
          messages: messages,
          lastUpdated: Date.now()
        }
      }));
      
      // Update last generated date on streamer object too
      setStreamers(prev => prev.map(s => 
        s.id === selectedStreamer.id ? { ...s, lastGeneratedDate: Date.now() } : s
      ));

    } catch (error) {
      console.error("Failed to generate chat", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const completedStreamerIds = new Set(Object.keys(generatedChats).filter(id => generatedChats[id]?.messages?.length > 0));

  // --- RENDER LOGIC ---

  if (isAuthChecking) {
    return <div className="h-screen w-full bg-black flex items-center justify-center text-kick-green">Loading...</div>;
  }

  if (!isAuthenticated) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex h-screen w-full bg-black text-white font-sans overflow-hidden relative">
      
      {/* Welcome / Follow Popup */}
      {showWelcomeModal && (
        <FollowPopup onClose={() => {
            setShowWelcomeModal(false);
        }} />
      )}

      {/* Sidebar */}
      <StreamerSidebar
        streamers={streamers}
        selectedStreamerId={selectedStreamer?.id || null}
        onSelect={handleStreamerSelect}
        onAddStreamer={handleAddStreamer}
        onDeleteStreamer={handleDeleteStreamer}
        onEditStreamer={handleEditStreamer}
        onSyncStreamer={handleSyncStreamer}
        onAutoDetectAll={handleAutoDetectAllAvatars}
        isDetectingAll={isDetectingAll}
        completedStreamerIds={completedStreamerIds}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {!selectedStreamer ? (
           <div className="flex items-center justify-center h-full text-gray-500 flex-col gap-4">
             <Layout className="w-16 h-16 opacity-50" />
             <p>Select a streamer to begin.</p>
           </div>
        ) : (
          <div className="flex flex-col h-full">
              {/* Chat Area */}
              <div className="flex-1 overflow-hidden mt-2">
                  <ChatInterface
                    streamer={selectedStreamer}
                    chatMessages={generatedChats[selectedStreamer.id]?.messages || []}
                    isGenerating={isGenerating}
                    onGenerate={() => handleGenerateChat(false)}
                    onForceRegenerate={() => handleGenerateChat(true)}
                  />
              </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;