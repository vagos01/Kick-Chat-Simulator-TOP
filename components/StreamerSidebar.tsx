import React, { useMemo, useState, useRef } from 'react';
import { Streamer } from '../types';
import { Search, User, Plus, X, Trash2, Edit2, ExternalLink, Upload, Wand2, RefreshCw, Loader2, AlertTriangle, BadgeCheck, Settings, MessageSquare } from 'lucide-react';

interface StreamerSidebarProps {
  streamers: Streamer[];
  selectedStreamerId: string | null;
  onSelect: (streamer: Streamer) => void;
  onAddStreamer: (url: string) => void;
  onDeleteStreamer: (id: string) => void;
  onEditStreamer: (id: string, updates: Partial<Streamer>) => void;
  onSyncStreamer: (id: string) => Promise<void>;
  onAutoDetectAll: () => void;
  isDetectingAll: boolean;
  completedStreamerIds: Set<string>;
}

const FALLBACK_AVATAR = "https://kick.com/favicon.ico";

// Helper to fetch metadata (avatar) via Microlink API (Client Side)
const fetchAvatarFromUrl = async (url: string): Promise<string> => {
  try {
    const response = await fetch(`https://api.microlink.io?url=${encodeURIComponent(url)}&meta=true`);
    const data = await response.json();
    if (data.status === 'success' && data.data) {
       return data.data.image?.url || data.data.logo?.url || FALLBACK_AVATAR;
    }
  } catch (e) {
    console.error("Meta fetch failed", e);
  }
  return FALLBACK_AVATAR;
};

// Helper to resize image to prevent localStorage overflow
const resizeImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const maxSize = 128; // 128x128 is plenty for an avatar
        let width = img.width;
        let height = img.height;
        
        if (width > height) {
          if (width > maxSize) {
            height *= maxSize / width;
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width *= maxSize / height;
            height = maxSize;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const StreamerSidebar: React.FC<StreamerSidebarProps> = ({ 
  streamers, 
  selectedStreamerId, 
  onSelect, 
  onAddStreamer, 
  onDeleteStreamer,
  onEditStreamer,
  onSyncStreamer,
  onAutoDetectAll,
  isDetectingAll,
  completedStreamerIds
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newStreamerUrl, setNewStreamerUrl] = useState('');
  const [syncingIds, setSyncingIds] = useState<Set<string>>(new Set());

  // Editing state - Modal
  const [editingStreamer, setEditingStreamer] = useState<Streamer | null>(null);
  const [editForm, setEditForm] = useState<Partial<Streamer>>({});
  const [isFetchingAvatar, setIsFetchingAvatar] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredStreamers = useMemo(() => {
    if (!searchQuery) return streamers;
    return streamers.filter(s => s.username.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [streamers, searchQuery]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newStreamerUrl.trim()) {
      onAddStreamer(newStreamerUrl);
      setNewStreamerUrl('');
      setIsAdding(false);
    }
  };

  const startEditing = (e: React.MouseEvent, streamer: Streamer) => {
    e.stopPropagation();
    setEditingStreamer(streamer);
    setEditForm({
        username: streamer.username,
        url: streamer.url,
        avatar: streamer.avatar || '',
        verified: streamer.verified || false,
        gender: streamer.gender || 'Unknown',
        language: streamer.language || 'Mixed',
        region: streamer.region || 'International',
        category: streamer.category || 'Just Chatting'
    });
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingStreamer) {
      onEditStreamer(editingStreamer.id, editForm);
      setEditingStreamer(null);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    // Direct delete call without confirmation dialog to ensure it works reliably
    onDeleteStreamer(id);
  };
  
  const handleSyncClick = async (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      if (syncingIds.has(id)) return;
      
      setSyncingIds(prev => new Set(prev).add(id));
      try {
          await onSyncStreamer(id);
      } finally {
          setSyncingIds(prev => {
              const next = new Set(prev);
              next.delete(id);
              return next;
          });
      }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const resized = await resizeImage(file);
        setEditForm(prev => ({ ...prev, avatar: resized }));
      } catch (error) {
        console.error("Failed to process image", error);
        alert("Failed to process image. Please try another file.");
      }
    }
  };

  const handleAutoFetchAvatar = async () => {
    if (!editForm.url) return;
    setIsFetchingAvatar(true);
    const avatarUrl = await fetchAvatarFromUrl(editForm.url);
    setIsFetchingAvatar(false);
    
    if (avatarUrl) {
      setEditForm(prev => ({ ...prev, avatar: avatarUrl }));
    }
  };

  return (
    <div className="flex flex-col h-full bg-kick-gray border-r border-gray-800 w-80 relative z-20 shadow-2xl">
      <div className="p-4 border-b border-gray-800 bg-kick-gray z-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-white tracking-tight">Streamers ({streamers.length})</h2>
          <div className="flex gap-1">
             <button
                type="button"
                onClick={onAutoDetectAll}
                className={`p-2 rounded-lg transition-all duration-300 hover:scale-110 active:scale-95 ${isDetectingAll ? 'bg-kick-green text-black animate-pulse-glow' : 'hover:bg-white/10 text-gray-400 hover:text-kick-green'}`}
                title={isDetectingAll ? "Stop Detection" : "Auto-Detect All"}
              >
                {isDetectingAll ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
              </button>
              <button
                type="button"
                onClick={() => setIsAdding(!isAdding)}
                className="p-2 hover:bg-white/10 rounded-lg text-gray-400 hover:text-kick-green transition-all duration-300 hover:scale-110 active:scale-95"
                title={isAdding ? "Cancel" : "Add Streamer"}
              >
                {isAdding ? <X size={18} /> : <Plus size={18} />}
              </button>
          </div>
        </div>

        {isAdding && (
          <form onSubmit={handleAddSubmit} className="mb-4 animate-slide-down">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="kick.com/username"
                className="flex-1 bg-black/50 border border-gray-700 rounded-lg py-2 px-3 text-sm text-white focus:outline-none focus:border-kick-green focus:ring-1 focus:ring-kick-green transition-all"
                value={newStreamerUrl}
                onChange={(e) => setNewStreamerUrl(e.target.value)}
                autoFocus
              />
              <button
                type="submit"
                disabled={!newStreamerUrl.trim()}
                className="bg-kick-green text-black font-bold text-sm px-3 rounded-lg hover:bg-green-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
              >
                Add
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1 ml-1 animate-fade-in">Validates URL.</p>
          </form>
        )}

        <div className="relative group">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 transition-colors group-focus-within:text-kick-green" />
          <input
            type="text"
            placeholder="Search streamers..."
            className="w-full bg-black/50 border border-gray-700 rounded-lg py-2 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-kick-green focus:ring-1 focus:ring-kick-green transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {filteredStreamers.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm animate-fade-in flex flex-col items-center">
             <User className="w-8 h-8 mb-2 opacity-20" />
             No streamers found
          </div>
        ) : (
          <div className="py-2 space-y-0.5">
            {filteredStreamers.map((streamer, index) => {
              const isInvalid = streamer.status === 'invalid';
              const isSyncing = syncingIds.has(streamer.id);
              const hasChat = completedStreamerIds.has(streamer.id);

              return (
                <div
                    key={streamer.id}
                    className={`group w-full flex items-center hover:bg-white/5 transition-all duration-200 opacity-0 animate-slide-up ${
                    selectedStreamerId === streamer.id 
                        ? 'bg-white/10 border-l-4 border-kick-green shadow-[inset_10px_0_20px_-10px_rgba(83,252,24,0.1)]' 
                        : isInvalid ? 'border-l-4 border-red-500 bg-red-500/5' : 'border-l-4 border-transparent'
                    }`}
                    style={{ animationDelay: `${index * 40}ms` }}
                >
                    <button
                        type="button"
                        onClick={() => onSelect(streamer)}
                        className="flex-1 flex items-center px-4 py-3 text-left min-w-0 outline-none"
                    >
                        <div className={`w-9 h-9 rounded-full bg-gray-700 flex items-center justify-center mr-3 shrink-0 overflow-hidden border transition-all duration-300 group-hover:scale-105 ${isInvalid ? 'border-red-500' : 'border-gray-800 group-hover:border-gray-600'}`}>
                            {streamer.avatar ? (
                                <img src={streamer.avatar} alt={streamer.username} className="w-full h-full object-cover" />
                            ) : (
                                <User className="w-4 h-4 text-gray-400" />
                            )}
                        </div>
                        <div className="overflow-hidden flex-1">
                            <div className="flex items-center gap-2">
                                <p className={`text-sm font-medium truncate transition-colors ${selectedStreamerId === streamer.id ? 'text-kick-green' : isInvalid ? 'text-red-400' : 'text-gray-200 group-hover:text-white'}`}>
                                    {streamer.username}
                                </p>
                                {streamer.verified && (
                                  <BadgeCheck size={14} className="text-black fill-kick-green shrink-0 animate-in zoom-in" />
                                )}
                                {hasChat && (
                                    <span title="Chat Generated" className="flex items-center">
                                        <MessageSquare size={14} className="text-kick-green fill-kick-green/20 shrink-0" />
                                    </span>
                                )}
                                {isInvalid && (
                                    <span title="Link appears broken" className="flex items-center">
                                        <AlertTriangle size={12} className="text-red-500 shrink-0" />
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-2 text-xs mt-0.5">
                                {hasChat ? (
                                    <span className="text-kick-green flex items-center gap-1 font-medium">
                                        <span className="w-1.5 h-1.5 rounded-full bg-kick-green"></span>
                                        Complete
                                    </span>
                                ) : (
                                    <span className="text-gray-500 flex items-center gap-1 group-hover:text-gray-400 transition-colors">
                                        <span className="w-1.5 h-1.5 rounded-full bg-gray-600"></span>
                                        Not Yet
                                    </span>
                                )}
                                {streamer.category && streamer.category !== 'Just Chatting' && (
                                  <span className="text-gray-500 px-1.5 py-0.5 rounded bg-white/5 border border-white/5 text-[10px] truncate max-w-[80px]">
                                    {streamer.category}
                                  </span>
                                )}
                            </div>
                        </div>
                    </button>
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-2 group-hover:translate-x-0 focus-within:opacity-100 mr-2 gap-1">
                         <button
                            type="button"
                            onClick={(e) => handleSyncClick(e, streamer.id)}
                            disabled={isSyncing}
                            className="p-1.5 text-gray-500 hover:text-kick-green hover:bg-white/10 rounded-lg transition-all duration-200 hover:scale-110 disabled:opacity-50"
                            title="Sync Link & Avatar"
                        >
                            <RefreshCw size={16} className={isSyncing ? "animate-spin" : ""} />
                        </button>
                        <button
                            type="button"
                            onClick={(e) => startEditing(e, streamer)}
                            className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-all duration-200 hover:scale-110"
                            title="Edit Details"
                        >
                            <Settings size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={(e) => handleDeleteClick(e, streamer.id)}
                            className="p-1.5 text-gray-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all duration-200 hover:scale-110"
                            title="Delete Streamer"
                        >
                            <Trash2 size={16} />
                        </button>
                    </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingStreamer && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center backdrop-blur-sm p-4 overflow-y-auto animate-fade-in">
              <div className="bg-kick-gray border border-gray-700 rounded-xl p-6 w-full max-w-lg shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto custom-scrollbar">
                  <div className="flex justify-between items-center mb-6 border-b border-gray-800 pb-4">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Edit2 size={18} className="text-kick-green" />
                        Edit Streamer Settings
                      </h3>
                      <button type="button" onClick={() => setEditingStreamer(null)} className="text-gray-400 hover:text-white transition-colors hover:rotate-90 duration-300">
                          <X size={20} />
                      </button>
                  </div>
                  <form onSubmit={saveEdit} className="space-y-6">
                      
                      {/* Identity Section */}
                      <div className="space-y-4 pb-4">
                        <h4 className="text-sm font-bold text-kick-green uppercase tracking-wider mb-2">Identity</h4>
                          
                          <div className="flex items-center gap-4 bg-black/20 p-4 rounded-xl border border-gray-800">
                            <div className="relative group">
                                <div className="w-16 h-16 rounded-full bg-gray-700 border-2 border-gray-600 flex items-center justify-center overflow-hidden shrink-0 transition-all duration-300 group-hover:border-kick-green">
                                    {editForm.avatar ? (
                                        <img src={editForm.avatar} alt="Avatar" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                                    ) : (
                                        <User className="w-8 h-8 text-gray-400" />
                                    )}
                                </div>
                                <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer duration-300" onClick={() => fileInputRef.current?.click()}>
                                    <Upload size={20} className="text-white transform scale-90 group-hover:scale-100 transition-transform" />
                                </div>
                            </div>
                            
                            <div className="flex-1">
                                <label className="block text-xs font-medium text-gray-400 mb-2">Profile Picture</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="file" 
                                        ref={fileInputRef} 
                                        onChange={handleFileUpload} 
                                        accept="image/*" 
                                        className="hidden" 
                                    />
                                    <button type="button" onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-white text-xs rounded border border-gray-700 transition-all active:scale-95">
                                        <Upload size={12} /> Upload
                                    </button>
                                    <button type="button" onClick={handleAutoFetchAvatar} disabled={isFetchingAvatar || !editForm.url} className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-kick-green text-xs rounded border border-gray-700 transition-all active:scale-95 disabled:opacity-50 disabled:transform-none">
                                        {isFetchingAvatar ? <RefreshCw size={12} className="animate-spin" /> : <Wand2 size={12} />} Auto-Detect
                                    </button>
                                </div>
                            </div>
                          </div>

                          <div className="p-4 border border-gray-700 rounded-xl border-dashed relative mt-6">
                            <span className="absolute -top-2.5 left-4 bg-kick-gray px-2 text-xs font-bold text-gray-500 uppercase">Profile Details</span>
                            <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-400 mb-1">Username</label>
                                        <input type="text" className="w-full bg-black/50 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-kick-green transition-all" value={editForm.username || ''} onChange={e => setEditForm({...editForm, username: e.target.value})} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-400 mb-1">Gender</label>
                                        <select 
                                            className="w-full bg-black/50 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-kick-green appearance-none transition-all"
                                            value={editForm.gender}
                                            onChange={e => setEditForm({...editForm, gender: e.target.value as any})}
                                        >
                                            <option value="Unknown">Unknown</option>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                        </select>
                                    </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-400 mb-1">Stream Category</label>
                                        <select 
                                            className="w-full bg-black/50 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-kick-green appearance-none transition-all"
                                            value={editForm.category}
                                            onChange={e => setEditForm({...editForm, category: e.target.value})}
                                            title="Select the stream category to generate relevant chat messages"
                                        >
                                            <option value="Just Chatting">Just Chatting</option>
                                            <option value="Slots & Casino">Slots & Casino</option>
                                            <option value="IRL">IRL</option>
                                            <option value="GTA V RP / RED DEAD RP">GTA V RP / RED DEAD RP</option>
                                            <option value="FPS/Shooter / Battle Royale">FPS/Shooter / Battle Royale</option>
                                            <option value="EA SPORTS FC™ / eFootball™">EA SPORTS FC™ / eFootball™</option>
                                            <option value="Free Fire / PUBG: Battlegrounds">Free Fire / PUBG: Battlegrounds</option>
                                            <option value="League of Legends">League of Legends</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-400 mb-1">Region</label>
                                        <select 
                                            className="w-full bg-black/50 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-kick-green appearance-none transition-all"
                                            value={editForm.region}
                                            onChange={e => setEditForm({...editForm, region: e.target.value})}
                                        >
                                            <option value="International">International</option>
                                            <option value="Arabic">Arabic</option>
                                            <option value="Moroccan">Moroccan</option>
                                            <option value="Algerian">Algerian</option>
                                            <option value="French">French</option>
                                            <option value="Spanish">Spanish</option>
                                        </select>
                                    </div>
                            </div>
                            
                            <div>
                                <label className="block text-xs font-medium text-gray-400 mb-1">Chat Language</label>
                                <select 
                                    className="w-full bg-black/50 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-kick-green appearance-none transition-all"
                                    value={editForm.language}
                                    onChange={e => setEditForm({...editForm, language: e.target.value})}
                                >
                                    <option value="Mixed">Mixed</option>
                                    <option value="English">English</option>
                                    <option value="Moroccan Darija">Moroccan Darija</option>
                                    <option value="Algerian Darija">Algerian Darija</option>
                                    <option value="Arabic (General)">Arabic (General)</option>
                                    <option value="Spanish">Spanish</option>
                                    <option value="French">French</option>
                                </select>
                            </div>
                          </div>
                          
                          <div>
                              <label className="block text-xs font-medium text-gray-400 mb-1">Stream URL</label>
                              <div className="relative group">
                                <input 
                                  type="text" 
                                  className="w-full bg-black/50 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-kick-green pr-8 transition-all" 
                                  value={editForm.url || ''} 
                                  onChange={e => setEditForm({...editForm, url: e.target.value})} 
                                />
                                <a href={editForm.url} target="_blank" rel="noreferrer" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-kick-green transition-colors"><ExternalLink size={14} /></a>
                              </div>
                          </div>
                      </div>

                      <div className="flex justify-between items-center pt-4 border-t border-gray-800">
                          <button
                            type="button"
                            onClick={() => {
                                if (editingStreamer) {
                                    onDeleteStreamer(editingStreamer.id);
                                    setEditingStreamer(null);
                                }
                            }}
                            className="flex items-center gap-2 px-3 py-2 text-sm font-bold text-red-500 bg-red-500/10 hover:bg-red-500 hover:text-white rounded border border-red-500/20 transition-all active:scale-95"
                          >
                             <Trash2 size={16} /> Delete Streamer
                          </button>
                          
                          <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setEditingStreamer(null)}
                                className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 text-sm font-bold bg-kick-green text-black rounded hover:bg-green-400 transition-all hover:scale-[1.02] active:scale-95"
                            >
                                Save Configuration
                            </button>
                          </div>
                      </div>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
};

export default StreamerSidebar;