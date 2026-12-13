import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Scale, ArrowLeft, Loader2 } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";

const emailSchema = z.string().email("Invalid email address");
const passwordSchema = z.string().min(6, "Password must be at least 6 characters");

// A simple SVG Google Icon component
const GoogleIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.85 3.18-1.73 4.1-1.02 1.02-2.6 1.84-4.84 1.84-5.84 0-10.62-4.78-10.62-10.62s4.78-10.62 10.62-10.62c3.32 0 5.62 1.36 6.92 2.62l2.5-2.5C20.44 1.18 17.02 0 12.48 0 5.6 0 0 5.6 0 12.48s5.6 12.48 12.48 12.48c7.2 0 12.04-4.82 12.04-12.48 0-.82-.06-1.62-.18-2.42H12.48z" fill="currentColor"/>
    </svg>
);

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("roshnixxvi@gmail.com");
  const [password, setPassword] = useState("Roshni@26");
  const [fullName, setFullName] = useState("Roshni");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate("/chat");
      }
    });
  }, [navigate]);

  const handleGoogleSignIn = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      emailSchema.parse(email);
      if (!isLogin) passwordSchema.parse(password);
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({ title: "Validation Error", description: error.errors[0].message, variant: "destructive" });
        return;
      }
    }
    setLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        toast({ title: "Welcome back!", description: "You've been successfully logged in." });
      } else {
        const { error } = await supabase.auth.signUp({
          email: email.trim(), password, options: { data: { full_name: fullName.trim() } }
        });
        if (error) throw error;
        toast({ title: "Account Created!", description: "Please check your email to verify your account." });
      }
      navigate("/chat");
    } catch (error: any) {
      toast({ title: "Authentication Failed", description: error.message || "An unexpected error occurred.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
      <div className="min-h-screen w-full bg-background flex items-center justify-center p-4 relative overflow-hidden">
        {/* Background Glows */}
        <div className="absolute top-0 -left-4 w-72 h-72 bg-primary/20 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob -z-10"></div>
        <div className="absolute bottom-0 -right-4 w-72 h-72 bg-accent/20 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000 -z-10"></div>

        <div className="absolute top-4 right-4 z-10">
          <ThemeToggle />
        </div>

        <Button variant="ghost" className="absolute top-4 left-4 z-10" onClick={() => navigate("/")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>

        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-4xl"
        >
          <Card className="grid md:grid-cols-2 rounded-xl shadow-2xl overflow-hidden border-border/50">
            {/* Left Branding Panel */}
            <div className="hidden md:flex flex-col justify-center p-8 bg-muted/50">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-12 w-12 bg-primary rounded-lg flex items-center justify-center shadow-lg shadow-primary/30">
                  <Scale className="h-6 w-6 text-primary-foreground" />
                </div>
                <h1 className="text-3xl font-bold">LegalAI</h1>
              </div>
              <p className="text-lg text-muted-foreground">Clarity in Law, Instantly.</p>
              <p className="mt-4 text-muted-foreground">
                Access comprehensive Indian legal information powered by cutting-edge AI. Sign in to unlock your personal legal assistant.
              </p>
            </div>

            {/* Right Form Panel */}
            <div className="p-8">
              <CardHeader className="p-0 mb-6 text-left">
                <CardTitle className="text-2xl">{isLogin ? "Welcome Back" : "Create an Account"}</CardTitle>
                <CardDescription>{isLogin ? "Sign in to continue to LegalAI." : "Get started in seconds."}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <AnimatePresence>
                    {!isLogin && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.3 }}
                            className="space-y-2 overflow-hidden"
                        >
                          <Label htmlFor="fullName">Full Name</Label>
                          <Input id="fullName" type="text" placeholder="John Doe" value={fullName} onChange={(e) => setFullName(e.target.value)} required={!isLogin} />
                        </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input id="password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {loading ? "Processing..." : isLogin ? "Sign In" : "Sign Up"}
                  </Button>
                </form>

                <div className="mt-6 text-center text-sm">
                  <button type="button" onClick={() => setIsLogin(!isLogin)} className="text-primary hover:underline">
                    {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
                  </button>
                </div>
              </CardContent>
            </div>
          </Card>
        </motion.div>
      </div>
  );
};

export default Auth;