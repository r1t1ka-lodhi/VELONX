"use client";

import { useFormSubmit } from "@/lib/hooks/useFormSubmit";
import { secureFetch } from "@/lib/utils/csrf";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2, CheckCircle2, Sparkles, Lightbulb, Code, Github } from "lucide-react";
import toast from "react-hot-toast";

export default function SubmitProjectPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    techStack: [] as string[],
    goals: '',
    teamSize: '',
    githubUrl: '',
  });
  const [techInput, setTechInput] = useState('');

  const handleAddTech = () => {
    if (techInput.trim() && formData.techStack.length < 15) {
      setFormData({
        ...formData,
        techStack: [...formData.techStack, techInput.trim()],
      });
      setTechInput('');
    }
  };

  const handleRemoveTech = (index: number) => {
    setFormData({
      ...formData,
      techStack: formData.techStack.filter((_, i) => i !== index),
    });
  };

  const { submit: handleSubmit, submitting: loading } = useFormSubmit(async () => {
    const pendingTech = techInput.trim();
    const techStack = pendingTech && formData.techStack.length < 15
      ? [...formData.techStack, pendingTech]
      : formData.techStack;
    if (techStack.length === 0) {
      toast.error('Please add at least one technology');
      return;
    }
    const title = formData.title.trim();
    const description = formData.description.trim();
    const goals = formData.goals.trim();
    if (!title || !description || !goals) {
      toast.error("Enter a project title, description, and goals");
      return;
    }

    try {
      const response = await secureFetch('/api/user-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          type: 'PROJECT_SUBMISSION',
          reason: JSON.stringify({
            title,
            description,
            techStack,
            goals,
            teamSize: formData.teamSize,
            githubUrl: formData.githubUrl || undefined,
            submittedBy: session?.user?.id,
          }),
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setSubmitted(true);
      } else {
        toast.error(data.error?.message || (typeof data.error === "string" ? data.error : "Failed to submit project idea"));
      }
    } catch (error) {
      console.error('Submission error:', error);
      toast.error('Failed to submit project idea');
    }
  });

  if (status === 'unauthenticated') {
    router.push('/auth/login');
    return null;
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center bg-background">
        <div className="w-16 h-16 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen pt-24 bg-background">
        <div className="container mx-auto max-w-2xl py-20">
          <div className="text-center">
            <div className="w-24 h-24 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-8">
              <CheckCircle2 className="w-12 h-12 text-green-500" />
            </div>
            <h1 className="heading-section text-4xl mb-4">
              Project Idea Submitted!
            </h1>
            <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
              Thank you for submitting your project idea. Our team will review it and get back to you within 48 hours.
            </p>
            <div className="bg-muted/40 border border-border rounded-2xl p-6 mb-8 text-left max-w-md mx-auto">
              <h3 className="font-bold text-foreground mb-3">What happens next?</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span>Our team reviews your project idea</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span>Once approved, it will appear in &quot;Running Projects&quot;</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span>Other students can request to join your project</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span>You&apos;ll manage join requests from your dashboard</span>
                </li>
              </ul>
            </div>
            <div className="flex gap-4 justify-center">
              <Button
                onClick={() => router.push('/projects')}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl px-8"
              >
                Browse Projects
              </Button>
              <Button
                onClick={() => router.push('/')}
                variant="outline"
                className="font-bold rounded-xl px-8"
              >
                Back to Home
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 bg-background">
      {/* Header */}
      <section className="py-12 bg-muted/20 border-b border-border">
        <div className="container mx-auto max-w-4xl">
          <Button
            onClick={() => router.back()}
            variant="ghost"
            className="mb-6 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-4 py-2 text-sm font-medium text-primary mb-6">
            <Sparkles className="w-4 h-4" />
            Submit Project Idea
          </div>
          <h1 className="heading-display text-4xl md:text-5xl mb-4">
            Build Something Amazing
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl">
            Have an innovative project idea? Share it with our community! Once approved, you&apos;ll lead the project and collaborate with talented students.
          </p>
        </div>
      </section>

      {/* Form */}
      <section className="py-12">
        <div className="container mx-auto max-w-4xl">
          <Card className="bg-card border border-border shadow-lg rounded-4xl overflow-hidden">
            <CardHeader className="p-10 border-b border-border">
              <CardTitle className="heading-card text-2xl">
                Project Submission
              </CardTitle>
              <p className="text-muted-foreground mt-2">
                Tell us about your project idea
              </p>
            </CardHeader>
            <CardContent className="p-10">
              <form onSubmit={handleSubmit} className="space-y-8">
                {/* Project Information */}
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <Lightbulb className="w-5 h-5 text-primary" />
                    Project Details
                  </h3>

                  <div className="space-y-2">
                    <Label htmlFor="title" className="text-sm font-bold text-foreground">
                      Project Title *
                    </Label>
                    <Input
                      id="title"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="e.g., AI-Powered Study Buddy, Community Food Sharing App"
                      className="h-12 bg-muted/40 border-border rounded-xl"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description" className="text-sm font-bold text-foreground">
                      Project Description *
                    </Label>
                    <textarea
                      id="description"
                      required
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe what your project does, the problem it solves, and its key features..."
                      maxLength={1000}
                      className="w-full h-40 bg-muted/40 border border-border rounded-xl p-4 text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring resize-none"
                    />
                    <p className="text-xs text-muted-foreground text-right">
                      {formData.description.length}/1000 characters
                    </p>
                  </div>
                </div>

                {/* Technical Details */}
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <Code className="w-5 h-5 text-primary" />
                    Technical Stack
                  </h3>

                  <div className="space-y-4">
                    <Label className="text-sm font-bold text-foreground">
                      Technologies * (Add at least 1)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        value={techInput}
                        onChange={(e) => setTechInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTech();
                          }
                        }}
                        placeholder="e.g., React, Node.js, Python, MongoDB"
                        className="h-12 bg-muted/40 border-border rounded-xl"
                      />
                      <Button
                        type="button"
                        onClick={handleAddTech}
                        disabled={!techInput.trim() || formData.techStack.length >= 15}
                        className="h-12 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl"
                      >
                        Add
                      </Button>
                    </div>
                    {formData.techStack.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        {formData.techStack.map((tech, index) => (
                          <Badge
                            key={index}
                            className="bg-primary/10 text-primary border border-primary/20 font-bold px-3 py-1.5 text-sm hover:bg-primary/20 cursor-pointer"
                            onClick={() => handleRemoveTech(index)}
                          >
                            {tech} ×
                          </Badge>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {formData.techStack.length}/15 technologies added. Click on a tech to remove it.
                    </p>
                  </div>
                </div>

                {/* GitHub Repository URL */}
                <div className="space-y-2">
                  <Label htmlFor="githubUrl" className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Github className="w-4 h-4" />
                    GitHub Repository URL
                    <span className="text-muted-foreground font-normal text-xs">(optional)</span>
                  </Label>
                  <Input
                    id="githubUrl"
                    type="url"
                    value={formData.githubUrl}
                    onChange={(e) => setFormData({ ...formData, githubUrl: e.target.value })}
                    placeholder="https://github.com/username/repo"
                    className="h-12 bg-muted/40 border-border rounded-xl"
                  />
                  <p className="text-xs text-muted-foreground">
                    Link your existing repository, or add it later when your project is approved.
                  </p>
                </div>

                {/* Project Goals */}
                <div className="space-y-2">
                  <Label htmlFor="goals" className="text-sm font-bold text-foreground">
                    Project Goals &amp; Expected Outcomes *
                  </Label>
                  <textarea
                    id="goals"
                    required
                    value={formData.goals}
                    onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
                    placeholder="What do you hope to achieve with this project? What will be the final deliverables?"
                    maxLength={500}
                    className="w-full h-32 bg-muted/40 border border-border rounded-xl p-4 text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {formData.goals.length}/500 characters
                  </p>
                </div>

                {/* Team Size */}
                <div className="space-y-2">
                  <Label htmlFor="teamSize" className="text-sm font-bold text-foreground">
                    Ideal Team Size *
                  </Label>
                  <Input
                    id="teamSize"
                    type="number"
                    required
                    min="2"
                    max="10"
                    value={formData.teamSize}
                    onChange={(e) => setFormData({ ...formData, teamSize: e.target.value })}
                    placeholder="e.g., 4"
                    className="h-12 bg-muted/40 border-border rounded-xl"
                  />
                  <p className="text-xs text-muted-foreground">
                    How many team members (including you) would be ideal for this project?
                  </p>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-14 bg-primary hover:bg-primary/90 text-primary-foreground font-black rounded-xl text-lg"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Submitting Project...
                    </>
                  ) : (
                    'Submit Project Idea'
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
