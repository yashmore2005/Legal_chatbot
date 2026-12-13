import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Scale, MessageSquare, Shield, Zap, ChevronRight } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

// Animation variants for Framer Motion
const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: "easeInOut" }
  },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2,
    },
  },
};

const Index = () => {
  const navigate = useNavigate();

  return (
      <div className="min-h-screen bg-background text-foreground relative overflow-hidden">
        {/* Background Glows for modern feel */}
        <div className="absolute top-0 -left-4 w-72 h-72 bg-primary/20 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob -z-10"></div>
        <div className="absolute top-0 -right-4 w-72 h-72 bg-accent/20 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000 -z-10"></div>
        <div className="absolute -bottom-8 left-20 w-72 h-72 bg-primary/10 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000 -z-10"></div>

        {/* Header */}
        <motion.header
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="border-b border-border/50 sticky top-0 bg-background/80 backdrop-blur-lg supports-[backdrop-filter]:bg-background/60 z-50"
        >
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center shadow-lg shadow-primary/30">
                <Scale className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">LegalAI</span>
            </div>
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <Button onClick={() => navigate("/auth")} variant="default">
                Get Started
              </Button>
            </div>
          </div>
        </motion.header>

        {/* Hero Section */}
        <section className="py-24 md:py-32 px-4 relative">
          <div className="container mx-auto max-w-6xl">
            <motion.div
                initial="hidden"
                animate="visible"
                variants={fadeIn}
                className="text-center space-y-6"
            >
              <h1 className="text-5xl md:text-7xl font-bold tracking-tighter">
                AI Legal Assistant for
                <span className="text-primary block md:inline mt-2 md:mt-0"> Indian Law</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
                Get instant, accurate answers to your legal queries about Indian law. From constitutional matters to civil procedures, we've got you covered.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
                <Button
                    size="lg"
                    onClick={() => navigate("/auth")}
                    className="group inline-flex items-center justify-center gap-2 shadow-lg hover:shadow-primary/40 transition-all duration-300 transform hover:-translate-y-1"
                >
                  Start Chatting Now <MessageSquare className="h-4 w-4 group-hover:animate-wiggle" />
                </Button>
                <Button size="lg" variant="outline" onClick={() => navigate("/auth")} className="group">
                  Learn More <ChevronRight className="h-4 w-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </motion.div>
          </div>
        </section>

        {/* How It Works Section */}
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={staggerContainer}
            className="py-20 px-4 bg-muted/30"
        >
          <div className="container mx-auto max-w-6xl">
            <div className="text-center mb-12">
              <h2 className="text-4xl font-bold mb-4 tracking-tighter">How It Works</h2>
              <p className="text-muted-foreground text-lg">
                Getting legal information has never been easier.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              {[{ title: "Create Your Account", desc: "Sign up in seconds. No complicated setup required." },
                { title: "Ask Your Question", desc: "Type your legal query in plain language about any aspect of Indian law." },
                { title: "Get AI-Powered Answers", desc: "Receive detailed, accurate responses based on Indian law within seconds." }
              ].map((step, i) => (
                  <motion.div key={i} variants={fadeIn}>
                    <Card className="border-border/50 hover:border-primary/50 transition-colors h-full transform hover:-translate-y-2 hover:shadow-xl">
                      <CardContent className="pt-6 text-center space-y-4">
                        <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto border-2 border-primary/20">
                          <span className="text-2xl font-bold text-primary">{i + 1}</span>
                        </div>
                        <h3 className="text-xl font-semibold">{step.title}</h3>
                        <p className="text-muted-foreground">{step.desc}</p>
                      </CardContent>
                    </Card>
                  </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* Features Section */}
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={staggerContainer}
            className="py-20 px-4"
        >
          <div className="container mx-auto max-w-6xl">
            <div className="text-center mb-12">
              <h2 className="text-4xl font-bold mb-4 tracking-tighter">Why Choose LegalAI?</h2>
              <p className="text-muted-foreground text-lg">
                Powerful features designed for clarity and speed.
              </p>
            </div>
            <div className="grid md:grid-cols-2 gap-10">
              {[
                { icon: MessageSquare, title: "Natural Conversation", desc: "Chat naturally with our AI. No legal jargon required - just ask in plain English or Hindi." },
                { icon: Shield, title: "Indian Law Focused", desc: "Specialized exclusively in Indian legal matters - from IPC to civil law and constitutional rights." },
                { icon: Zap, title: "Instant Responses", desc: "Get answers in real-time. No waiting, no appointments - just instant legal information." },
                { icon: Scale, title: "Comprehensive Coverage", desc: "From criminal law to property disputes, our AI covers all major areas of Indian legislation." }
              ].map((feature, i) => (
                  <motion.div key={i} variants={fadeIn} className="flex gap-4 items-start">
                    <div className="h-12 w-12 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0 border border-primary/20">
                      <feature.icon className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                      <p className="text-muted-foreground">{feature.desc}</p>
                    </div>
                  </motion.div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* CTA Section */}
        <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
            variants={fadeIn}
            className="py-20 px-4 bg-muted/30"
        >
          <div className="container mx-auto max-w-4xl text-center space-y-6">
            <h2 className="text-4xl font-bold tracking-tighter">Ready to Get Legal Clarity?</h2>
            <p className="text-xl text-muted-foreground">
              Join thousands of users who trust LegalAI for their legal queries.
            </p>
            <Button
                size="lg"
                onClick={() => navigate("/auth")}
                className="shadow-lg hover:shadow-primary/40 transition-all duration-300 transform hover:-translate-y-1"
            >
              Get Started for Free
            </Button>
            <p className="text-sm text-muted-foreground pt-4">
              * Responses are for informational purposes only and not a substitute for professional legal advice.
            </p>
          </div>
        </motion.section>

        {/* Footer */}
        <footer className="border-t border-border/50 py-8 px-4">
          <div className="container mx-auto max-w-6xl text-center text-muted-foreground">
            <p>© 2025 LegalAI. Built with ❤️ for India.</p>
            <p className="text-sm mt-2">
              All information provided is for educational purposes only.
            </p>
          </div>
        </footer>
      </div>
  );
};

export default Index;