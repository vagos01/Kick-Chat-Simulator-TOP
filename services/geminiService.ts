import { GoogleGenAI, Type } from "@google/genai";
import { ChatMessage, Streamer } from '../types';

let genAI: GoogleGenAI | null = null;

const getAIClient = (): GoogleGenAI => {
  if (!genAI) {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      throw new Error("API Key not found in environment variables");
    }
    genAI = new GoogleGenAI({ apiKey });
  }
  return genAI;
};

// Analyze username to guess gender/language/verification/region/category if unknown
export const analyzeStreamerProfile = async (username: string): Promise<{ gender: 'Male'|'Female'|'Unknown', language: string, verified: boolean, region: string, category: string }> => {
    const ai = getAIClient();
    const prompt = `
        Analyze the username "${username}" for a live streamer on Kick.com.
        
        Your task is to predict the likely:
        1. GENDER: "Male", "Female", or "Unknown".
        2. CHAT LANGUAGE/DIALECT:
           - Analyze the name for cultural cues.
           - specifically look for "Arabizi" patterns (using numbers like 3, 7, 9 in words) common in North Africa.
           - Examples: "Maghribi", "Casawi" -> Moroccan Darija. "Dz", "Algerie" -> Algerian Darija. "Tn" -> Tunisian.
           - Look for French signals ("Le", "La", "Fr", "Du").
           - Look for Spanish/Portuguese signals (LATAM vs Spain).
           - If standard English name, return "English".
           - If it seems mixed, return "Mixed".
        3. REGION:
           - Based on the language/dialect, guess the region.
           - Examples: "North Africa", "Middle East", "Europe", "North America", "South America" (LATAM).
        4. VERIFIED STATUS:
           - Guess TRUE only if the name sounds highly official, branded, or is a widely known partner. Otherwise FALSE.
        5. STREAM CATEGORY:
           - Guess the likely category based on keywords in the name.
           - "slots", "bet", "spin", "win" -> "Slots & Casino".
           - "rp", "roleplay", "gta", "nopixel", "rdr", "red dead", "cowboy" -> "GTA V RP / RED DEAD RP".
           - "fps", "aim", "shot", "cod", "val", "fortnite", "fn", "build", "apex", "warzone" -> "FPS/Shooter / Battle Royale".
           - "fifa", "fc24", "efootball", "pes", "fut" -> "EA SPORTS FC™ / eFootball™".
           - "pubg", "free fire", "ff", "mobile" -> "Free Fire / PUBG: Battlegrounds".
           - "irl", "travel", "vlog", "outside" -> "IRL".
           - Options: "Just Chatting", "Slots & Casino", "IRL", "GTA V RP / RED DEAD RP", "FPS/Shooter / Battle Royale", "EA SPORTS FC™ / eFootball™", "Free Fire / PUBG: Battlegrounds", "League of Legends", "Other".
           - Default to "Just Chatting" if unsure.

        Return JSON matching this schema:
        {
            "gender": "Male" | "Female" | "Unknown",
            "language": "string",
            "region": "string",
            "verified": boolean,
            "category": "string"
        }
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-preview',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        gender: { type: Type.STRING, enum: ["Male", "Female", "Unknown"] },
                        language: { type: Type.STRING },
                        region: { type: Type.STRING },
                        verified: { type: Type.BOOLEAN },
                        category: { type: Type.STRING }
                    }
                }
            }
        });
        
        const text = response.text || "{}";
        const json = JSON.parse(text);
        return {
            gender: json.gender || 'Unknown',
            language: json.language || 'Mixed',
            region: json.region || 'International',
            verified: json.verified || false,
            category: json.category || 'Just Chatting'
        };
    } catch (e) {
        return { gender: 'Unknown', language: 'Mixed', verified: false, region: 'International', category: 'Just Chatting' };
    }
};

export const generateStreamerChat = async (streamer: Streamer): Promise<ChatMessage[]> => {
  const ai = getAIClient();
  
  const gender = streamer.gender || 'Unknown';
  const language = streamer.language || 'Mixed';
  const region = streamer.region || 'International';
  const category = streamer.category || 'Just Chatting';

  // Advanced prompt for higher creativity, cultural relevance, and safety compliance
  // NOW ENHANCED with specific Cultural Nuances, Regional context, Dialect Instructions, and CATEGORY Context.
  const prompt = `
    You are an advanced creative writing AI acting as a simulator for a Kick.com live stream chat.
    
    TARGET STREAMER PROFILE:
    - Username: "${streamer.username}"
    - Gender: "${gender}"
    - Region: "${region}"
    - Primary Language/Dialect: "${language}"
    - Stream Category: "${category}"
    
    ### INSTRUCTIONS FOR PERSONALIZATION & CULTURAL NUANCE:

    1. **LANGUAGE & DIALECT SPECIFICS (Crucial)**:
       - The chat MUST be generated primarily in **${language}**.
       
       - **If Moroccan Darija** (Region: North Africa): 
         - Use strong Arabizi (numbers: 3=aa, 7=h, 9=q/k). 
         - Keywords: "Nadi", "l9owa", "Sat", "Lay7fdk", "Rojola", "Tbarkallah", "W", "Rojal", "Chba3tina", "la la kayn".
         - Vibe: Brotherhood, chaotic fun, hype.

       - **If Algerian Darija** (Region: North Africa):
         - Mix of Arabic/Berber/French (Francarabe). Use Arabizi (numbers: 3, 7, 9).
         - Keywords: "Wesh", "Ya kho", "Saha", "Bezzaf", "Hbal", "Fort", "Chabba", "Rani", "Khawa", "Sahit", "Normal", "Grave", "Rak", "123", "Dz".
         - Vibe: Energetic, fast-paced, resilient, brotherhood ("Khawa Khawa").
       
       - **If Arabic (General/Gulf/Levantine)** (Region: Middle East): 
         - Use standard Arabic chat or Gulf/Levantine dialect terms.
         - Keywords: "Kfo", "Ya Wahsh", "Estamir", "Mubdi3", "Habibi", "Wallah", "GG", "Aslo", "A7la stream".
       
       - **If Spanish** (Region: Spain or LATAM): 
         - Use enthusiastic Spanish gaming slang.
         - Keywords: "Vamos", "Crack", "Ídolo", "Grande", "Juegazo", "Buena", "Ojo", "GG", "Dale", "Maquina".
         
       - **If French/Français** (Region: Europe/North Africa): 
         - Keywords: "Dinguerie", "Propre", "Le boss", "W", "Carré", "Masterclass", "Gg", "Lourd".
       
       - **If English** (Region: NA/UK/International): 
         - Keywords: "W", "L", "Cooked", "Locked in", "Glazing", "Goat", "Cap", "Bet", "Real".
       
       - **If Mixed**: Naturally blend English gaming terms (GG, W, Lag) with the local dialect identified above.

    2. **CATEGORY SPECIFIC CONTEXT (CRITICAL)**:
       - **Current Category: ${category}**
       - **INSTRUCTION**: You MUST blend the identified Language/Dialect (${language}) with the Category context. 
         - *Example (Slots + Algerian)*: "Sahit! Max win hada!" instead of generic "Nice win".
         - *Example (FPS + Spanish)*: "Buena aim crack!" instead of "Nice aim".
       
       - **If "Slots & Casino"**:
         - Focus on gambling: "MAX WIN", "RIPPED", "BONUS?", "PRINTING", "SCAM", "AGAIN", "DO A BUY", "FULL SCREEN", "RTP IS DEAD", "W SCRIPT".
         - Vibe: High energy, addictive, financial swings.
       
       - **If "GTA V RP / RED DEAD RP"**:
         - Focus on immersive Roleplay: "IC", "OOC", "Meta", "Fail RP", "Clip that", "+1", "W RP", "Funny af", "Police?", "Gang war", "Sheriff", "Robbery", "Cinema", "God RP".
         - Vibe: Story-driven, reacting to character interactions, "Cinema".
       
       - **If "FPS/Shooter / Battle Royale" (CoD, Valorant, Fortnite, Apex, Warzone)**:
         - Focus on skill & mechanics: "AIMBOT", "CLUTCH", "NICE SHOT", "CRACKED", "RES?", "SENS?", "LAG", "WHAT WAS THAT", "CARRY", "DIFF".
         - **Fortnite/BR specific**: "Boxed", "Piece control", "200 pump", "Builds", "Zone", "Rotate", "Gulag", "Loadout", "Third party", "Sweat".
         - Vibe: Competitive, tactical, hype for skills, high APM.
         
       - **If "League of Legends" / "MOBA"**:
         - Focus on gameplay: "INTING", "FF 15", "JUNGLE DIFF", "BROKEN CHAMP", "NERF", "GANK", "W PLAY", "REPORT", "MACRO".
         - Vibe: Competitive, complaining, backseat gaming.

       - **If "Free Fire / PUBG: Battlegrounds"**:
         - Focus on Mobile/specific BR: "BOOYAH", "Chicken Dinner", "Headshot", "Gloo wall", "Revive", "Rush", "Zone", "Camper", "Hacker?", "Lag", "Pc or Mobile?".
         - Vibe: Intense, young audience, tactical.

       - **If "IRL"**:
         - Focus on reality: "Where is this?", "Food looks good", "Stream sniper", "Camera angle", "W view", "Lag", "Disconnect", "Hello from [Country]", "Be safe".
         - Vibe: Curious, voyeuristic, friendly, travel-oriented.

       - **If "EA SPORTS FC™ / eFootball™"**:
         - Focus on Football/Soccer: "Scripted", "Griddy", "Pack luck", "WL", "Sweaty", "Goal", "Offside", "Var", "Sui", "Ankara Messi", "Handicap", "Meta team".
         - Vibe: Passionate, complaining about game mechanics, celebrating goals.

       - **If "Just Chatting" / "Other"**:
         - Conversational: Reacting to topics, videos, "Link?", "Story time", "Opinion on X?", "You look good", "W fit".

    3. **GENDER DYNAMICS & TONE**:
       - **Context**: The streamer is identified as **${gender}**.
       - **If Male**: 
         - Use terms of respect and brotherhood: "King", "Goat", "Chef", "Brother", "G".
         - If North African/Arabic: "Rojola", "Khay", "Ssi [Name]", "Rak Nadi", "Ya Ostora", "Ya kho".
         - If Spanish: "Tío", "Bro", "Hermano".
         - Tone: Hype, bro-culture, competitive support.
       - **If Female**: 
         - Use supportive, uplifting terms: "Queen", "Best streamer", "Slay", "So pretty", "Sis".
         - If North African/Arabic: "Lala", "Zin", "Tbarkallah 3lik", "Nawarti", "Ya Malika".
         - If Spanish: "Reina", "Guapa", "Diosa".
         - Tone: Protective, admiring, cheerful, avoiding toxicity or weird behavior.
       - **If Unknown**: Keep terms neutral: "Streamer", "Boss", "Legend", "Pro".

    4. **AUDIENCE VIBE**:
       - Tone: **POSITIVE, SUPPORTIVE, AUTHENTIC FOLLOWER VIBE.**
       - **NO Negativity, NO Toxicity, NO Bad Language.** 
       - The chat must feel like genuine fans reacting to gameplay or just hanging out.

    ### CONTENT DISTRIBUTION:
    - 40% Direct Hype/Compliments (using the gender/dialect/region specific terms above).
    - 40% Category Specific Reactions (gambling terms for slots, tactical for fps, etc., BLENDED with language).
    - 20% Short Slang/Emotes (e.g., "W", "GG", "❤️❤️", "😂😂", "💀💀").

    ### OUTPUT FORMAT:
    - Generate exactly **200** unique messages.
    - Return ONLY a JSON array of objects with a "text" property.
    - Example: [{"text": "W stream"}, {"text": "Nadi bro"}, {"text": "Lay7fdk"}]
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview', // Upgraded to Pro model for complex creative tasks
      contents: prompt,
      config: {
        temperature: 1.5, // High temperature for maximum variety
        maxOutputTokens: 8192, // Ensure enough tokens for 200 messages
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING },
            }
          }
        }
      }
    });

    const jsonText = response.text || "[]";
    let parsed: { text: string }[] = [];
    
    try {
        parsed = JSON.parse(jsonText);
    } catch (e) {
        console.error("Failed to parse AI response", e);
        return [];
    }

    return parsed.map((item, index) => ({
      id: `${streamer.username}-${Date.now()}-${index}`,
      text: item.text,
      timestamp: new Date().toISOString(),
    }));

  } catch (error) {
    console.error("Error generating chat:", error);
    return [
      { id: 'err-1', text: 'System: Connection to chat server interrupted.', timestamp: new Date().toISOString() },
      { id: 'err-2', text: 'System: Retrying connection...', timestamp: new Date().toISOString() },
    ];
  }
};