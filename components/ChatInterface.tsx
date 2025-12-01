import React, { useRef, useEffect } from 'react';
import { Streamer, ChatMessage } from '../types';
import { Download, Play, MessageSquare, ExternalLink, RefreshCw, BadgeCheck, RotateCcw } from 'lucide-react';

interface ChatInterfaceProps {
  streamer: Streamer;
  chatMessages: ChatMessage[];
  isGenerating: boolean;
  onGenerate: () => void;
  onForceRegenerate?: () => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ streamer, chatMessages, isGenerating, onGenerate, onForceRegenerate }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const handleExport = () => {
    if (chatMessages.length === 0) return;

    // Create TXT content - Just the messages, one per line
    const txtContent = chatMessages.map(msg => msg.text).join("\n");

    const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${streamer.username}_chat_log.txt`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col h-full bg-black/40 animate-fade-in">
      {/* Header */}
      <div className="h-16 border-b border-gray-800 flex items-center justify-between px-6 bg-kick-gray z-10 shadow-sm">
        <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center text-black font-bold text-lg overflow-hidden border border-gray-600 transition-transform duration-300 hover:scale-110">
                {streamer.avatar ? (
                    <img src={streamer.avatar} alt={streamer.username} className="w-full h-full object-cover" />
                ) : (
                     <div className="w-full h-full bg-kick-green flex items-center justify-center">
                        {streamer.username.charAt(0).toUpperCase()}
                     </div>
                )}
            </div>
            <div>
                <h1 className="text-lg font-bold text-white flex items-center gap-2">
                    {streamer.username}
                    {streamer.verified && (
                        <BadgeCheck size={18} className="text-black fill-kick-green animate-in zoom-in" />
                    )}
                    <a href={streamer.url} target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-kick-green transition-colors">
                        <ExternalLink size={14} />
                    </a>
                </h1>
                {isGenerating ? (
                    <span className="text-xs text-yellow-500 font-medium flex items-center gap-1 animate-pulse">
                        <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
                        Generating...
                    </span>
                ) : chatMessages.length > 0 ? (
                    <span className="text-xs text-kick-green font-medium flex items-center gap-1 animate-fade-in">
                        <span className="w-2 h-2 rounded-full bg-kick-green"></span>
                        Complete
                    </span>
                ) : (
                    <span className="text-xs text-gray-500 font-medium flex items-center gap-1 animate-fade-in">
                        <span className="w-2 h-2 rounded-full bg-gray-600"></span>
                        Not Yet
                    </span>
                )}
            </div>
        </div>
        <div className="flex gap-3">
             {/* Show Regenerate button if chat exists */}
             {chatMessages.length > 0 && onForceRegenerate && (
                <button
                    onClick={onForceRegenerate}
                    disabled={isGenerating}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-300 font-medium rounded hover:bg-gray-700 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-95 border border-gray-700 text-sm"
                >
                    <RotateCcw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
                    Regenerate Chat
                </button>
             )}

             {/* Show main generate button if chat doesn't exist (or even if it does, but primary action) */}
             {chatMessages.length === 0 && (
                <button
                    onClick={onGenerate}
                    disabled={isGenerating}
                    className="flex items-center gap-2 px-4 py-2 bg-kick-green text-black font-bold rounded hover:bg-green-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 hover:scale-[1.02] active:scale-95 text-sm shadow-lg shadow-kick-green/10"
                >
                    {isGenerating ? (
                        <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Generating...
                        </>
                    ) : (
                        <>
                            <Play className="w-4 h-4" />
                            Generate Chat
                        </>
                    )}
                </button>
             )}

            <button
                onClick={handleExport}
                disabled={chatMessages.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white font-medium rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 active:scale-95 border border-gray-700 text-sm"
            >
                <Download className="w-4 h-4" />
                Export TXT
            </button>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-hidden relative flex flex-col">
        {chatMessages.length === 0 && !isGenerating ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500 gap-4 animate-fade-in">
            <MessageSquare className="w-16 h-16 opacity-20" />
            <p className="text-lg font-medium">No chat generated yet.</p>
            <p className="text-sm max-w-md text-center text-gray-600">Click "Generate Chat" to simulate a live chat experience for {streamer.username} using Gemini AI.</p>
          </div>
        ) : (
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar"
          >
             {/* Disclaimer */}
             <div className="bg-yellow-900/10 border border-yellow-700/30 rounded p-2 mb-4 text-xs text-yellow-600/80 text-center select-none">
                This chat is AI-generated simulation. It does not represent real users.
            </div>

            {chatMessages.map((msg, idx) => (
              <div 
                key={msg.id} 
                className="group opacity-0 animate-slide-up"
                style={{ animationDelay: `${idx * 10}ms` }}
              >
                <div className="bg-transparent hover:bg-white/5 p-1.5 rounded px-2 text-sm leading-relaxed text-gray-200 break-words font-medium transition-all duration-200 hover:translate-x-1 border-l-2 border-transparent hover:border-white/10">
                  {/* We are requested NOT to show username or time, JUST the chat content. */}
                  {msg.text}
                </div>
              </div>
            ))}
            
            {isGenerating && (
                <div className="flex justify-center p-6 opacity-0 animate-fade-in">
                     <span className="w-2 h-2 bg-kick-green rounded-full mx-1 animate-[bounce_1s_infinite]"></span>
                     <span className="w-2 h-2 bg-kick-green rounded-full mx-1 animate-[bounce_1s_infinite_0.1s]"></span>
                     <span className="w-2 h-2 bg-kick-green rounded-full mx-1 animate-[bounce_1s_infinite_0.2s]"></span>
                </div>
            )}
          </div>
        )}
      </div>
      
      {/* Footer Info */}
       <div className="h-8 border-t border-gray-800 bg-kick-gray flex items-center justify-between px-4 text-xs text-gray-600">
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span> Model: gemini-3-pro-preview</span>
            <span>{chatMessages.length} messages</span>
      </div>
    </div>
  );
};

export default ChatInterface;