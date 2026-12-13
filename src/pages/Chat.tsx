import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Scale, Send, LogOut, Plus, Loader2, Sparkles, Book, Shield } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  sources?: string[];
}

const Chat = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      loadOrCreateConversation();
    }
  }, [user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  const loadOrCreateConversation = async () => {
    if (!user) return;

    try {
      const { data: conversations, error } = await supabase
          .from("conversations")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1);

      if (error) {
        console.error("Error loading conversations:", error);
        toast({
          title: "Error",
          description: "Failed to load conversation",
          variant: "destructive",
        });
        return;
      }

      if (conversations && conversations.length > 0) {
        setConversationId(conversations[0].id);
        await loadMessages(conversations[0].id);
      } else {
        await createNewConversation();
      }
    } catch (err) {
      console.error("Unexpected error:", err);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };

  const createNewConversation = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
          .from("conversations")
          .insert({
            user_id: user.id,
            title: "New Conversation",
          })
          .select()
          .single();

      if (error) {
        console.error("Error creating conversation:", error);
        toast({
          title: "Error",
          description: "Failed to create conversation",
          variant: "destructive",
        });
        return;
      }

      setConversationId(data.id);
      setMessages([]);
    } catch (err) {
      console.error("Unexpected error creating conversation:", err);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    }
  };

  const loadMessages = async (convId: string) => {
    try {
      const { data, error } = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", convId)
          .order("created_at", { ascending: true });

      if (error) {
        console.error("Error loading messages:", error);
        toast({
          title: "Error",
          description: "Failed to load messages",
          variant: "destructive",
        });
        return;
      }

      const typedMessages: Message[] = (data || []).map((msg) => ({
        id: msg.id,
        role: msg.role as "user" | "assistant",
        content: msg.content,
        created_at: msg.created_at,
      }));

      setMessages(typedMessages);
    } catch (err) {
      console.error("Unexpected error loading messages:", err);
    }
  };

  const saveMessage = async (role: "user" | "assistant", content: string) => {
    if (!conversationId) return;

    try {
      const { error } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        role,
        content,
      });

      if (error) {
        console.error("Failed to save message:", error);
      }
    } catch (err) {
      console.error("Unexpected error saving message:", err);
    }
  };

  const streamChat = async (userMessage: string) => {
    if (!conversationId) return;

    const { data: { session }, error: sessionError } = await supabase.auth.getSession();

    if (sessionError || !session) {
      toast({
        title: "Authentication Error",
        description: "Could not retrieve user session. Please log in again.",
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    const conversationMessages = [
      ...messages.map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: userMessage },
    ];

    const tempMessageId = crypto.randomUUID();

    try {
      // Add empty assistant message
      setMessages((prev) => [
        ...prev,
        { id: tempMessageId, role: "assistant", content: "", created_at: new Date().toISOString() },
      ]);

      const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/legal-chat`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ messages: conversationMessages }),
          }
      );

      console.log("Response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to get response from the server.");
      }

      if (!response.body) {
        throw new Error("The response body is empty.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process SSE messages
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || ""; // Keep incomplete message in buffer

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.type === "status") {
                // Show status message
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === tempMessageId ? { ...m, content: data.content } : m
                    )
                );
              } else if (data.type === "response") {
                // Show actual response
                assistantMessage = data.content;
                setMessages((prev) =>
                    prev.map((m) =>
                        m.id === tempMessageId ? { ...m, content: assistantMessage } : m
                    )
                );
              } else if (data.type === "done") {
                // Save to database
                if (assistantMessage) {
                  await saveMessage("assistant", assistantMessage);
                }
              } else if (data.type === "error") {
                throw new Error(data.content);
              }
            } catch (e) {
              console.warn("Failed to parse SSE message:", line);
            }
          }
        }
      }

    } catch (error) {
      console.error("Error streaming chat:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to get response",
        variant: "destructive",
      });
      setMessages((prev) => prev.filter((m) => m.id !== tempMessageId));
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !conversationId || isStreaming) return;

    const userMessage = input.trim();
    setInput("");
    setIsStreaming(true);

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userMessage,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    await saveMessage("user", userMessage);
    await streamChat(userMessage);
    setIsStreaming(false);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (authLoading) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
          <div className="relative">
            <div className="absolute inset-0 blur-2xl bg-gradient-to-r from-blue-400 to-indigo-400 opacity-20 animate-pulse rounded-full"></div>
            <Loader2 className="h-12 w-12 animate-spin text-blue-600 dark:text-blue-400 relative z-10" />
          </div>
        </div>
    );
  }

  return (
      <div className="flex h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 overflow-hidden">
        {/* Animated background elements */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 -left-4 w-72 h-72 bg-purple-300 dark:bg-purple-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 animate-blob"></div>
          <div className="absolute top-0 -right-4 w-72 h-72 bg-yellow-300 dark:bg-yellow-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
          <div className="absolute -bottom-8 left-20 w-72 h-72 bg-pink-300 dark:bg-pink-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 animate-blob animation-delay-4000"></div>
        </div>

        {/* Sidebar with glassmorphism */}
        <div className="w-72 backdrop-blur-xl bg-white/70 dark:bg-slate-900/70 border-r border-white/20 dark:border-slate-700/50 flex flex-col shadow-2xl relative z-10">
          <div className="p-6 border-b border-white/20 dark:border-slate-700/50">
            <div className="flex items-center gap-3 group">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl blur-md opacity-75 group-hover:opacity-100 transition-opacity"></div>
                <div className="relative h-12 w-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg transform group-hover:scale-105 transition-transform">
                  <Scale className="h-6 w-6 text-white" />
                </div>
              </div>
              <div>
                <span className="font-bold text-xl bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent">LegalAI</span>
                <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <Sparkles className="h-3 w-3" />
                  <span>Powered by AI</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 p-4 space-y-2">
            <Button
                onClick={createNewConversation}
                className="w-full justify-start bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-200 border-0"
            >
              <Plus className="h-4 w-4 mr-2" />
              New Conversation
            </Button>

            <div className="pt-4 space-y-2">
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-sm">
                <Book className="h-4 w-4" />
                <span>Indian Law Expert</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-sm">
                <Shield className="h-4 w-4" />
                <span>Secure & Private</span>
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-white/20 dark:border-slate-700/50 space-y-3">
            <div className="flex items-center justify-between">
              <ThemeToggle />
              <Button
                  onClick={signOut}
                  variant="ghost"
                  size="sm"
                  className="hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col relative z-10">
          {/* Header with gradient */}
          <div className="backdrop-blur-xl bg-white/70 dark:bg-slate-900/70 border-b border-white/20 dark:border-slate-700/50 p-6 shadow-lg">
            <div className="max-w-4xl mx-auto">
              <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 dark:from-blue-400 dark:via-indigo-400 dark:to-purple-400 bg-clip-text text-transparent mb-1">
                Indian Legal AI Assistant
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Ask me anything about Indian law and get instant, AI-powered insights
              </p>
            </div>
          </div>

          {/* Messages Area */}
          <ScrollArea className="flex-1 p-6">
            <div className="max-w-4xl mx-auto space-y-6 pb-6">
              {messages.length === 0 && (
                  <div className="flex items-center justify-center min-h-[60vh]">
                    <Card className="p-12 text-center backdrop-blur-xl bg-white/70 dark:bg-slate-900/70 border-white/20 dark:border-slate-700/50 shadow-2xl max-w-2xl transform hover:scale-[1.02] transition-transform">
                      <div className="relative inline-block mb-6">
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full blur-2xl opacity-30 animate-pulse"></div>
                        <div className="relative h-20 w-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center mx-auto shadow-xl">
                          <Scale className="h-10 w-10 text-white" />
                        </div>
                      </div>
                      <h2 className="text-3xl font-bold mb-3 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent">
                        Welcome to LegalAI
                      </h2>
                      <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
                        Your intelligent companion for understanding Indian law. Ask any question and receive comprehensive, AI-powered legal insights.
                      </p>
                      <div className="mt-8 grid grid-cols-3 gap-4 text-sm">
                        <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                          <div className="text-2xl mb-1">⚖️</div>
                          <div className="font-semibold text-blue-700 dark:text-blue-300">Legal Expertise</div>
                        </div>
                        <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/30">
                          <div className="text-2xl mb-1">🔒</div>
                          <div className="font-semibold text-indigo-700 dark:text-indigo-300">Secure & Private</div>
                        </div>
                        <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-950/30">
                          <div className="text-2xl mb-1">⚡</div>
                          <div className="font-semibold text-purple-700 dark:text-purple-300">Instant Answers</div>
                        </div>
                      </div>
                    </Card>
                  </div>
              )}

              {messages.map((message, index) => (
                  <div
                      key={message.id}
                      className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} animate-in fade-in slide-in-from-bottom-4 duration-500`}
                      style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <div className={`max-w-[85%] ${message.role === "user" ? "order-2" : "order-1"}`}>
                      <div className={`flex items-start gap-3 ${message.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                        <div className={`flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center shadow-lg ${
                            message.role === "user"
                                ? "bg-gradient-to-br from-blue-500 to-indigo-600"
                                : "bg-gradient-to-br from-purple-500 to-pink-600"
                        }`}>
                          {message.role === "user" ? (
                              <span className="text-white font-semibold text-sm">You</span>
                          ) : (
                              <Scale className="h-5 w-5 text-white" />
                          )}
                        </div>
                        <Card
                            className={`p-5 shadow-xl backdrop-blur-xl border-white/20 dark:border-slate-700/50 transform hover:scale-[1.01] transition-all ${
                                message.role === "user"
                                    ? "bg-gradient-to-br from-blue-500 to-indigo-600 text-white border-0"
                                    : "bg-white/70 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100"
                            }`}
                        >
                          <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                        </Card>
                      </div>
                    </div>
                  </div>
              ))}

              {isStreaming && messages[messages.length - 1]?.role === "assistant" && messages[messages.length - 1]?.content === "" && (
                  <div className="flex justify-start animate-in fade-in slide-in-from-bottom-4">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center shadow-lg bg-gradient-to-br from-purple-500 to-pink-600">
                        <Scale className="h-5 w-5 text-white" />
                      </div>
                      <Card className="p-5 backdrop-blur-xl bg-white/70 dark:bg-slate-900/70 border-white/20 dark:border-slate-700/50 shadow-xl">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
                          <span className="text-sm text-slate-600 dark:text-slate-400">Thinking...</span>
                        </div>
                      </Card>
                    </div>
                  </div>
              )}
              <div ref={scrollRef} />
            </div>
          </ScrollArea>

          {/* Input Area with enhanced styling */}
          <div className="backdrop-blur-xl bg-white/70 dark:bg-slate-900/70 border-t border-white/20 dark:border-slate-700/50 p-6 shadow-2xl">
            <div className="max-w-4xl mx-auto">
              <div className="flex gap-3 mb-3">
                <div className="flex-1 relative group">
                  <Input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder="Ask a question about Indian law..."
                      disabled={isStreaming}
                      className="w-full h-14 px-6 text-base bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg focus:border-blue-500 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-500/20 transition-all pr-14"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">
                    <kbd className="px-2 py-1 text-xs bg-slate-100 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-600">↵</kbd>
                  </div>
                </div>
                <Button
                    onClick={handleSend}
                    disabled={isStreaming || !input.trim()}
                    className="h-14 w-14 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none border-0"
                >
                  {isStreaming ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                      <Send className="h-5 w-5" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center flex items-center justify-center gap-2">
                <Shield className="h-3 w-3" />
                Responses are for informational purposes only and not a substitute for professional legal advice.
              </p>
            </div>
          </div>

          <style>{`
          @keyframes blob {
            0% {
              transform: translate(0px, 0px) scale(1);
            }
            33% {
              transform: translate(30px, -50px) scale(1.1);
            }
            66% {
              transform: translate(-20px, 20px) scale(0.9);
            }
            100% {
              transform: translate(0px, 0px) scale(1);
            }
          }
          .animate-blob {
            animation: blob 7s infinite;
          }
          .animation-delay-2000 {
            animation-delay: 2s;
          }
          .animation-delay-4000 {
            animation-delay: 4s;
          }
        `}</style>
        </div>
      </div>
  );
};

export default Chat;
