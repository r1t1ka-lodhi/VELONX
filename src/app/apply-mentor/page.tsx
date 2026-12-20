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
import { ArrowLeft, Loader2, CheckCircle2, Sparkles, Briefcase, GraduationCap, Link as LinkIcon, Github, Twitter, Upload, Image as ImageIcon } from "lucide-react";
import toast from "react-hot-toast";
import { isValidGitHubUrl, isValidTwitterUrl, isValidLinkedInUrl } from "@/lib/validations/mentor";
import Image from "next/image";

export default function ApplyMentorPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [submitted, setSubmitted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    name: session?.user?.name || '',
    email: session?.user?.email || '',
    company: '',
    expertise: [] as string[],
    bio: '',
    imageUrl: '',
    linkedinUrl: '',
    githubUrl: '',
    twitterUrl: '',
    yearsOfExperience: '',
  });
  const [expertiseInput, setExpertiseInput] = useState('');
  const [validationErrors, setValidationErrors] = useState({
    linkedinUrl: '',
    githubUrl: '',
    twitterUrl: '',
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }

    setUploading(true);
    const uploadFormData = new FormData();
    uploadFormData.append('file', file);
    uploadFormData.append('folder', 'velonx/mentors');

    try {
      const response = await secureFetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: uploadFormData,
      });

      const data = await response.json();
      if (data.success) {
        setFormData(prev => ({ ...prev, imageUrl: data.url }));
        toast.success('Image uploaded successfully');
      } else {
        toast.error(data.error?.message || 'Failed to upload image');
      }
    } catch (error) {
      toast.error('Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleAddExpertise = () => {
    if (expertiseInput.trim() && formData.expertise.length < 10) {
      setFormData({
        ...formData,
        expertise: [...formData.expertise, expertiseInput.trim()],
      });
      setExpertiseInput('');
    }
  };

  const handleRemoveExpertise = (index: number) => {
    setFormData({
      ...formData,
      expertise: formData.expertise.filter((_, i) => i !== index),
    });
  };

  const validateUrl = (field: 'linkedinUrl' | 'githubUrl' | 'twitterUrl', value: string) => {
    if (!value) {
      setValidationErrors(prev => ({ ...prev, [field]: '' }));
      return true;
    }

    let isValid = false;
    let errorMessage = '';

    switch (field) {
      case 'linkedinUrl':
        isValid = isValidLinkedInUrl(value);
        errorMessage = 'Please enter a valid LinkedIn URL (e.g., https://linkedin.com/in/username)';
        break;
      case 'githubUrl':
        isValid = isValidGitHubUrl(value);
        errorMessage = 'Please enter a valid GitHub URL (e.g., https://github.com/username)';
        break;
      case 'twitterUrl':
        isValid = isValidTwitterUrl(value);
        errorMessage = 'Please enter a valid Twitter URL (e.g., https://twitter.com/username or https://x.com/username)';
        break;
    }

    setValidationErrors(prev => ({ ...prev, [field]: isValid ? '' : errorMessage }));
    return isValid;
  };

  const handleUrlChange = (field: 'linkedinUrl' | 'githubUrl' | 'twitterUrl', value: string) => {
    setFormData({ ...formData, [field]: value });
    validateUrl(field, value);
  };

  const { submit: handleSubmit, submitting: loading } = useFormSubmit(async () => {
    if (uploading) return;

    if (formData.expertise.length === 0) {
      toast.error('Please add at least one area of expertise');
      return;
    }

    const linkedinValid = validateUrl('linkedinUrl', formData.linkedinUrl);
    const githubValid = validateUrl('githubUrl', formData.githubUrl);
    const twitterValid = validateUrl('twitterUrl', formData.twitterUrl);

    if (!linkedinValid || !githubValid || !twitterValid) {
      toast.error('Please fix the URL validation errors before submitting');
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
          type: 'MENTOR_APPLICATION',
          reason: JSON.stringify({
            name: formData.name,
            email: formData.email,
            company: formData.company,
            expertise: formData.expertise,
            bio: formData.bio,
            imageUrl: formData.imageUrl || null,
            linkedinUrl: formData.linkedinUrl || null,
            githubUrl: formData.githubUrl || null,
            twitterUrl: formData.twitterUrl || null,
            yearsOfExperience: formData.yearsOfExperience,
          }),
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setSubmitted(true);
      } else {
        toast.error(data.error?.message || 'Failed to submit application');
      }
    } catch (error) {
      console.error('Application error:', error);
      toast.error('Failed to submit application');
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
              Application Submitted!
            </h1>
            <p className="text-muted-foreground text-lg mb-8 max-w-xl mx-auto">
              Thank you for applying to become a mentor. Our team will review your application and get back to you within 3-5 business days.
            </p>
            <div className="bg-muted/40 border border-border rounded-2xl p-6 mb-8 text-left max-w-md mx-auto">
              <h3 className="font-bold text-foreground mb-3">What happens next?</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span>Our team reviews your application</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span>We&apos;ll contact you for a brief interview</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                  <span>Once approved, you&apos;ll be added to our mentor directory</span>
                </li>
              </ul>
            </div>
            <div className="flex gap-4 justify-center">
              <Button
                onClick={() => router.push('/')}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl px-8"
              >
                Back to Home
              </Button>
              <Button
                onClick={() => router.push('/mentors')}
                variant="outline"
                className="font-bold rounded-xl px-8"
              >
                Browse Mentors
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
            Become a Mentor
          </div>
          <h1 className="heading-display text-4xl md:text-5xl mb-4">
            Share Your Knowledge
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl">
            Join our community of mentors and help shape the next generation of tech professionals. Share your experience, guide aspiring developers, and make a lasting impact.
          </p>
        </div>
      </section>

      {/* Form */}
      <section className="py-12">
        <div className="container mx-auto max-w-4xl">
          <Card className="bg-card border border-border shadow-lg rounded-4xl overflow-hidden">
            <CardHeader className="p-10 border-b border-border">
              <CardTitle className="heading-card text-2xl">
                Mentor Application
              </CardTitle>
              <p className="text-muted-foreground mt-2">
                Tell us about yourself and your expertise
              </p>
            </CardHeader>
            <CardContent className="p-10">
              <form onSubmit={handleSubmit} className="space-y-8">
                {/* Profile Image Upload */}
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-primary" />
                    Profile Image
                  </h3>

                  <div className="flex items-center gap-6">
                    <div className="w-32 h-32 rounded-full bg-muted flex items-center justify-center overflow-hidden border-4 border-border">
                      {formData.imageUrl ? (
                        <Image
                          src={formData.imageUrl}
                          alt="Profile preview"
                          className="w-full h-full object-cover"
                         width={500} height={500} />
                      ) : (
                        <ImageIcon className="w-12 h-12 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploading}
                        className="hidden"
                        id="profile-image-upload"
                      />
                      <Label
                        htmlFor="profile-image-upload"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-muted hover:bg-muted/80 rounded-xl cursor-pointer font-bold transition-colors"
                      >
                        {uploading ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Upload className="w-5 h-5" />
                            Upload Profile Image
                          </>
                        )}
                      </Label>
                      <p className="text-xs text-muted-foreground mt-3">
                        Optional. Max size: 5MB. Formats: JPG, PNG, WebP. Aspect ratio: 1:1
                      </p>
                    </div>
                  </div>
                </div>

                {/* Personal Information */}
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-primary" />
                    Personal Information
                  </h3>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="name" className="text-sm font-bold text-foreground">
                        Full Name *
                      </Label>
                      <Input
                        id="name"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="John Doe"
                        className="h-12 bg-muted/40 border-border rounded-xl"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-sm font-bold text-foreground">
                        Email Address *
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="john@example.com"
                        className="h-12 bg-muted/40 border-border rounded-xl"
                      />
                    </div>
                  </div>
                </div>

                {/* Professional Information */}
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-primary" />
                    Professional Background
                  </h3>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="company" className="text-sm font-bold text-foreground">
                        Current Company *
                      </Label>
                      <Input
                        id="company"
                        required
                        value={formData.company}
                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                        placeholder="e.g., Google, Microsoft, Startup Inc."
                        className="h-12 bg-muted/40 border-border rounded-xl"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="experience" className="text-sm font-bold text-foreground">
                        Years of Experience *
                      </Label>
                      <Input
                        id="experience"
                        type="number"
                        required
                        min="1"
                        value={formData.yearsOfExperience}
                        onChange={(e) => setFormData({ ...formData, yearsOfExperience: e.target.value })}
                        placeholder="5"
                        className="h-12 bg-muted/40 border-border rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="linkedin" className="text-sm font-bold text-foreground flex items-center gap-2">
                      <LinkIcon className="w-4 h-4" />
                      LinkedIn Profile (Optional)
                    </Label>
                    <Input
                      id="linkedin"
                      type="url"
                      value={formData.linkedinUrl}
                      onChange={(e) => handleUrlChange('linkedinUrl', e.target.value)}
                      placeholder="https://linkedin.com/in/yourprofile"
                      className={`h-12 bg-muted/40 border-border rounded-xl ${validationErrors.linkedinUrl ? 'ring-2 ring-destructive' : ''}`}
                    />
                    {validationErrors.linkedinUrl && (
                      <p className="text-xs text-destructive mt-1">{validationErrors.linkedinUrl}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="github" className="text-sm font-bold text-foreground flex items-center gap-2">
                        <Github className="w-4 h-4" />
                        GitHub Profile (Optional)
                      </Label>
                      <Input
                        id="github"
                        type="url"
                        value={formData.githubUrl}
                        onChange={(e) => handleUrlChange('githubUrl', e.target.value)}
                        placeholder="https://github.com/username"
                        className={`h-12 bg-muted/40 border-border rounded-xl ${validationErrors.githubUrl ? 'ring-2 ring-destructive' : ''}`}
                      />
                      {validationErrors.githubUrl && (
                        <p className="text-xs text-destructive mt-1">{validationErrors.githubUrl}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="twitter" className="text-sm font-bold text-foreground flex items-center gap-2">
                        <Twitter className="w-4 h-4" />
                        Twitter Profile (Optional)
                      </Label>
                      <Input
                        id="twitter"
                        type="url"
                        value={formData.twitterUrl}
                        onChange={(e) => handleUrlChange('twitterUrl', e.target.value)}
                        placeholder="https://twitter.com/username"
                        className={`h-12 bg-muted/40 border-border rounded-xl ${validationErrors.twitterUrl ? 'ring-2 ring-destructive' : ''}`}
                      />
                      {validationErrors.twitterUrl && (
                        <p className="text-xs text-destructive mt-1">{validationErrors.twitterUrl}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expertise */}
                <div className="space-y-4">
                  <Label className="text-sm font-bold text-foreground">
                    Areas of Expertise * (Add at least 1)
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      value={expertiseInput}
                      onChange={(e) => setExpertiseInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExpertise();
                        }
                      }}
                      placeholder="e.g., React, Node.js, Python, AI/ML"
                      className="h-12 bg-muted/40 border-border rounded-xl"
                    />
                    <Button
                      type="button"
                      onClick={handleAddExpertise}
                      disabled={!expertiseInput.trim() || formData.expertise.length >= 10}
                      className="h-12 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl"
                    >
                      Add
                    </Button>
                  </div>
                  {formData.expertise.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {formData.expertise.map((skill, index) => (
                        <Badge
                          key={index}
                          className="bg-primary/10 text-primary border border-primary/20 font-bold px-3 py-1.5 text-sm hover:bg-primary/20 cursor-pointer"
                          onClick={() => handleRemoveExpertise(index)}
                        >
                          {skill} ×
                        </Badge>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {formData.expertise.length}/10 skills added. Click on a skill to remove it.
                  </p>
                </div>

                {/* Bio */}
                <div className="space-y-2">
                  <Label htmlFor="bio" className="text-sm font-bold text-foreground">
                    Tell us about yourself *
                  </Label>
                  <textarea
                    id="bio"
                    required
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    placeholder="Share your background, what you're passionate about, and why you want to become a mentor..."
                    maxLength={1000}
                    className="w-full h-40 bg-muted/40 border border-border rounded-xl p-4 text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {formData.bio.length}/1000 characters
                  </p>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  disabled={loading || uploading}
                  className="w-full h-14 bg-primary hover:bg-primary/90 text-primary-foreground font-black rounded-xl text-lg"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Submitting Application...
                    </>
                  ) : (
                    'Submit Application'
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
