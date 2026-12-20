'use client';

import { useFormSubmit } from "@/lib/hooks/useFormSubmit";
import React, { useState } from 'react';
import { ArrowLeft, Compass, CheckCircle2, Circle, ExternalLink, Calendar, Timer, Award, Clock, HelpCircle, Loader2, XCircle, Edit, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import { secureFetch } from '@/lib/utils/csrf';
import Image from 'next/image';

interface Module {
  id: string;
  title: string;
  description: string;
  link: string;
  duration: string;
  order: number;
  completed: boolean;
}

interface PathDetailHubProps {
  path: {
    id: string;
    title: string;
    description: string;
    level: string;
    duration: string;
    badgeName?: string | null;
    badgeImageUrl?: string | null;
    hasCertificate?: boolean;
    progress: number;
    completedModules: number;
    modules: Module[];
    isStarted: boolean;
    isCompleted: boolean;
    certificateEarned: boolean;
    certificateUrl?: string;
    creatorId?: string | null;
    testStatus?: {
      id: string;
      testDate: string;
      status: string;
      score: number | null;
    } | null;
  };
  onBack: () => void;
  onRefresh: () => void;
  studentName?: string;
  currentUserId?: string;
  isAdmin?: boolean;
}

export const PathDetailHub: React.FC<PathDetailHubProps> = ({
  path,
  onBack,
  onRefresh,
  studentName = "A Velonx Student",
  currentUserId,
  isAdmin = false,
}) => {
  const [scheduling, setScheduling] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("10:00");
  const [retryTestId, setRetryTestId] = useState<string | null>(null);

  const [showModuleModal, setShowModuleModal] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [savingModule, setSavingModule] = useState(false);

  const isOwner = path.creatorId === currentUserId || isAdmin;

  const { submit: handleSaveModule } = useFormSubmit(async (e: React.FormEvent<HTMLFormElement>) => {
    setSavingModule(true);
    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      const moduleData = {
        title: formData.get("title") as string,
        description: formData.get("description") as string,
        link: formData.get("link") as string,
        duration: formData.get("duration") as string,
        order: editingModule ? editingModule.order : path.modules.length + 1,
      };

      const apiUrl = editingModule
        ? `/api/learning-paths/modules/${editingModule.id}`
        : `/api/learning-paths/${path.id}/modules`;

      const response = await secureFetch(apiUrl, {
        method: editingModule ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(moduleData),
      });

      const data = await response.json();
      if (data.success) {
        toast.success(editingModule ? "Checkpoint updated! 🎉" : "Checkpoint added! 🎉");
        setShowModuleModal(false);
        setEditingModule(null);
        onRefresh();
      } else {
        throw new Error(data.error?.message || "Failed to save checkpoint");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save checkpoint");
    } finally {
      setSavingModule(false);
    }
  });

  const handleDeleteModule = async (modId: string, title: string) => {
    if (!confirm(`Are you sure you want to delete checkpoint "${title}"?`)) {
      return;
    }

    try {
      const response = await secureFetch(`/api/learning-paths/modules/${modId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        toast.success("Checkpoint deleted");
        onRefresh();
      } else {
        throw new Error(data.error?.message || "Failed to delete checkpoint");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete checkpoint");
    }
  };

  const [completingModuleId, setCompletingModuleId] = useState<string | null>(null);

  const handleModuleClick = async (mod: Module) => {
    // Open the URL in a new window/tab
    window.open(mod.link, '_blank', 'noopener,noreferrer');

    // Automatically trigger module completion in the background
    setCompletingModuleId(mod.id);
    try {
      const response = await secureFetch(`/api/learning-paths/modules/${mod.id}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });
      const data = await response.json();
      if (data.success) {
        const isNowCompleted = data.data.completed;
        if (isNowCompleted) {
          toast.success(`Checkpoint completed! 🎉`);
        } else {
          toast.success("Checkpoint progress reset");
        }
        onRefresh();
      }
    } catch (error) {
      console.error("Failed to update module completion:", error);
    } finally {
      setCompletingModuleId(null);
    }
  };

  const { submit: handleScheduleTest } = useFormSubmit(async () => {
    if (!selectedDate) {
      toast.error("Please pick a test date");
      return;
    }

    setScheduling(true);
    try {
      const testDate = new Date(`${selectedDate}T${selectedTime}:00`);

      const response = await secureFetch(`/api/learning-paths/${path.id}/schedule-test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ testDate }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        toast.success("Exam successfully scheduled! Prepare well! 📅");
        setRetryTestId(null);
        onRefresh();
      } else {
        throw new Error(data.error?.message || "Failed to schedule test");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to schedule test");
    } finally {
      setScheduling(false);
    }
  });



  // Date limit helpers (must be today or in the future)
  const getMinDate = () => {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0'); // January is 0!
    const yyyy = today.getFullYear();
    return `${yyyy}-${mm}-${dd}`;
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-300">
      {/* Back Button and Path title info */}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          onClick={onBack}
          className="h-10 px-4 rounded-xl border border-border text-[#1A234A] hover:bg-muted font-bold text-sm cursor-pointer shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Roadmaps
        </Button>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.7fr_1fr] gap-8">
        
        {/* LEFT COLUMN: Modules Timeline */}
        <div className="space-y-6">
          <div className="card-glass-redesign bg-card border border-border rounded-3xl p-8 space-y-6">
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Badge className="bg-[#226CE0]/10 text-[#226CE0] font-black border-0 rounded-full px-3 py-1">
                  {path.level} Roadmap
                </Badge>
                {path.creatorId ? (
                  <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-950/20 dark:text-purple-400 font-extrabold border-0 rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wider">
                    Custom
                  </Badge>
                ) : (
                  <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 font-extrabold border-0 rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wider">
                    Official
                  </Badge>
                )}
              </div>
              <h2 className="heading-card text-2xl leading-tight">
                {path.title}
              </h2>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                {path.description}
              </p>
            </div>

            <div className="h-px bg-border/50" />

            {/* Checkpoints Checklist */}
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="heading-card text-base flex items-center gap-2">
                  <Compass className="w-5 h-5 text-[#226CE0]" />
                  Roadmap Checkpoints Timeline
                </h3>
                {isOwner && (
                  <Button
                    onClick={() => {
                      setEditingModule(null);
                      setShowModuleModal(true);
                    }}
                    className="h-9 px-3 bg-[#226CE0] hover:bg-[#334DAF] text-white font-bold rounded-xl text-xs cursor-pointer shadow-sm"
                  >
                    + Add Checkpoint
                  </Button>
                )}
              </div>

              <div className="relative pl-6 space-y-8 border-l border-zinc-200 dark:border-zinc-800 ml-4">
                {path.modules.map((mod, index) => (
                  <div key={mod.id} className="relative group/mod">
                    {/* Circle bullet indicator */}
                    <div className="absolute -left-10 top-0.5 z-10 flex items-center justify-center bg-background rounded-full p-1">
                      {mod.completed ? (
                        <CheckCircle2 className="w-6 h-6 text-green-500 fill-green-50/80" />
                      ) : (
                        <Circle className="w-6 h-6 text-zinc-300 dark:text-zinc-700 bg-background" />
                      )}
                    </div>

                    <div className="bg-muted/30 hover:bg-muted/50 rounded-2xl p-5 border border-border/40 hover:border-[#226CE0]/20 transition-all">
                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <h4 className="heading-card text-sm flex items-center gap-2">
                            <span>{index + 1}. {mod.title}</span>
                            {mod.completed && (
                              <span className="text-[10px] text-green-600 font-extrabold uppercase bg-green-50 dark:bg-green-950/20 px-2 py-0.5 rounded-full shrink-0">
                                Completed
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {mod.description}
                          </p>
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 pt-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Duration: {mod.duration}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isOwner && (
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingModule(mod);
                                  setShowModuleModal(true);
                                }}
                                className="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-all cursor-pointer border border-blue-200/50"
                                title="Edit Checkpoint"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteModule(mod.id, mod.title)}
                                className="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center transition-all cursor-pointer border border-red-200/50"
                                title="Delete Checkpoint"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          <Button
                            size="sm"
                            onClick={() => handleModuleClick(mod)}
                            disabled={completingModuleId === mod.id}
                            className={`h-9 px-4 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-none cursor-pointer ${
                              mod.completed
                                ? 'bg-muted hover:bg-muted/80 text-[#1A234A] border border-border'
                                : 'bg-[#226CE0] hover:bg-[#334DAF] text-white'
                            }`}
                          >
                            {completingModuleId === mod.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <>
                                <span>{mod.completed ? "Review Checkpoint" : "Start Checkpoint"}</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Path Stats / Badge / Exams Console */}
        <div className="space-y-6">
          
          {/* Progress Overview Card */}
          <div className="bg-card border border-border rounded-3xl p-6 shadow-md relative overflow-hidden">
            <h3 className="heading-card text-sm mb-4">Roadmap Progress</h3>
            
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <div>
                  <span className="block text-2xl font-black text-[#1A234A] dark:text-white">{path.progress}%</span>
                  <span className="text-xs text-muted-foreground">completed checkpoints</span>
                </div>
                <span className="text-xs font-bold text-muted-foreground">{path.completedModules} of {path.modules.length} Checkpoints</span>
              </div>

              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-linear-to-r from-[#226CE0] to-[#8B5CF6] rounded-full transition-all duration-500"
                  style={{ width: `${path.progress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Skill Badge Reward Card (conditional on having a badge) */}
          {path.badgeName && (
            <div className="bg-card border border-border rounded-3xl p-6 shadow-md text-center space-y-4 relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-24 h-24 bg-orange-500/5 rounded-full blur-2xl" />
              <h3 className="heading-card text-sm">Completion Skill Badge</h3>
              
              <div className="flex flex-col items-center py-4 space-y-3">
                <div className="relative w-24 h-24 bg-linear-to-br from-[#226CE0]/5 to-[#8B5CF6]/5 rounded-3xl flex items-center justify-center border border-border shadow-inner group">
                  <div className="absolute inset-0 rounded-3xl bg-linear-to-tr from-[#226CE0]/10 to-[#8B5CF6]/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 blur-sm" />
                  {path.badgeImageUrl ? (
                    <Image
                      src={path.badgeImageUrl}
                      alt={path.badgeName}
                      width={80}
                      height={80}
                      className="object-contain transition-transform duration-300 group-hover:scale-110 z-10"
                      unoptimized
                    />
                  ) : (
                    <Award className="w-16 h-16 text-orange-500 z-10" />
                  )}
                </div>
                <div>
                  <h4 className="heading-card text-base">{path.badgeName}</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {path.hasCertificate 
                      ? "Awarded after passing the certification test"
                      : "Awarded upon roadmap completion"
                    }
                  </p>
                </div>
              </div>
              
              <div className="h-px bg-border/50" />
              
              <div className="text-xs font-bold text-[#F0771A] flex items-center justify-center gap-1">
                <span>💎 Value: 500 XP Award</span>
              </div>
            </div>
          )}

          {/* Certification / Exam Panel */}
          {path.hasCertificate ? (
            <div className="bg-card border border-border rounded-3xl p-6 shadow-md space-y-4">
              <h3 className="heading-card text-sm flex items-center gap-2">
                <Award className="w-4 h-4 text-[#226CE0]" />
                Certificate Verification Console
              </h3>

              {path.certificateEarned ? (
                // CASE 4: CERTIFICATE EARNED
                <div className="bg-green-50 dark:bg-green-950/20 border border-green-200/50 rounded-2xl p-5 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 text-green-600 flex items-center justify-center mx-auto text-xl">
                    🎓
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-green-800 dark:text-green-400">Roadmap Certified!</h4>
                    <p className="text-xs text-green-700 dark:text-green-500 mt-1 leading-relaxed">
                      You passed the proficiency test! The Velonx team will coordinate with you to deliver your certificate.
                    </p>
                  </div>
                </div>
              ) : path.testStatus?.status === 'PENDING' || path.testStatus?.status === 'SCHEDULED' ? (
                // CASE 3: EXAM SCHEDULED
                <div className="bg-[#226CE0]/5 border border-[#226CE0]/20 rounded-2xl p-5 space-y-4 text-center">
                  <div className="w-12 h-12 rounded-full bg-[#226CE0]/10 text-[#226CE0] flex items-center justify-center mx-auto">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="heading-card text-sm">Exam Scheduled & Pending Review</h4>
                    <p className="text-xs text-muted-foreground mt-1">
                      Your test is scheduled for: <span className="font-bold text-[#226CE0]">{new Date(path.testStatus.testDate).toLocaleDateString()}</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                      The academy director will contact you regarding the offline test instructions. Once the admin reviews and approves the test, your certificate will be issued.
                    </p>
                  </div>
                </div>
              ) : path.testStatus?.status === 'FAILED' && path.testStatus.id !== retryTestId ? (
                // CASE 3.5: EXAM FAILED, CAN RESCHEDULE
                <div className="bg-red-50 dark:bg-red-950/20 border border-red-200/50 rounded-2xl p-5 space-y-4 text-center">
                  <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 flex items-center justify-center mx-auto">
                    <XCircle className="w-6 h-6 text-red-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-red-800 dark:text-red-400">Test Not Passed</h4>
                    <p className="text-xs text-red-700 dark:text-red-500 mt-1 leading-relaxed">
                      You did not pass the test this time. You can schedule another attempt when you are ready.
                    </p>
                  </div>
                  <Button
                    onClick={() => setRetryTestId(path.testStatus?.id ?? null)}
                    className="w-full h-11 bg-[#226CE0] hover:bg-[#334DAF] text-white font-bold rounded-xl text-xs cursor-pointer shadow-md"
                  >
                    Reschedule Test
                  </Button>
                </div>
              ) : path.isCompleted ? (
                // CASE 2: ROADMAP COMPLETED, ELIGIBLE TO SCHEDULE
                <div className="bg-amber-50/50 dark:bg-amber-950/10 border border-amber-200/50 rounded-2xl p-5 space-y-4">
                  <div className="text-center space-y-2">
                    <span className="text-2xl">⚡</span>
                    <h4 className="heading-card text-sm">Schedule Certification Test</h4>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      All checkpoints completed. Select a date/time to request your final certificate test.
                    </p>
                  </div>

                  <form onSubmit={handleScheduleTest} className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">Test Date</label>
                      <input
                        type="date"
                        required
                        min={getMinDate()}
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">Test Time</label>
                      <select
                        value={selectedTime}
                        onChange={(e) => setSelectedTime(e.target.value)}
                        className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                      >
                        <option value="09:00">09:00 AM</option>
                        <option value="10:00">10:00 AM</option>
                        <option value="11:00">11:00 AM</option>
                        <option value="13:00">01:00 PM</option>
                        <option value="14:00">02:00 PM</option>
                        <option value="15:00">03:00 PM</option>
                        <option value="16:00">04:00 PM</option>
                      </select>
                    </div>
                    <Button
                      type="submit"
                      disabled={scheduling}
                      className="w-full h-11 bg-[#F0771A] hover:bg-[#D96510] text-white font-bold rounded-xl text-xs cursor-pointer shadow-md shadow-orange-500/10"
                    >
                      {scheduling ? "Scheduling..." : "Schedule Certification Test"}
                    </Button>
                  </form>
                </div>
              ) : (
                // CASE 1: ROADMAP INCOMPLETE
                <div className="bg-gray-50 dark:bg-zinc-900/40 rounded-2xl p-5 text-center space-y-2.5">
                  <HelpCircle className="w-8 h-8 text-zinc-300 mx-auto" />
                  <h4 className="text-xs font-bold text-gray-500">Test Locked</h4>
                  <p className="text-[11px] text-gray-400 leading-relaxed max-w-xs mx-auto">
                    Complete all modules to unlock certification test scheduling. Every accessed module checkpoint records progress.
                  </p>
                </div>
              )}
            </div>
          ) : (
            // IF ROADMAP DOES NOT OFFER A CERTIFICATE
            path.isCompleted ? (
              <div className="bg-green-50 dark:bg-green-950/20 border border-green-200/50 rounded-2xl p-5 text-center space-y-3 shadow-sm">
                <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 text-green-600 flex items-center justify-center mx-auto text-2xl">
                  🎉
                </div>
                <div>
                  <h4 className="text-sm font-black text-green-800 dark:text-green-400">Roadmap Completed!</h4>
                  <p className="text-xs text-green-700 dark:text-green-500 mt-1 leading-relaxed">
                    Congratulations! You have completed all module checkpoints for this roadmap. Keep up the great work!
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 dark:bg-zinc-900/40 rounded-2xl p-5 text-center space-y-2.5">
                <HelpCircle className="w-8 h-8 text-zinc-300 mx-auto" />
                <h4 className="text-xs font-bold text-gray-500">Roadmap In Progress</h4>
                <p className="text-[11px] text-gray-400 leading-relaxed max-w-xs mx-auto">
                  Complete all checkpoints to finish this learning path. Every accessed checkpoint updates your progress.
                </p>
              </div>
            )
          )}
        </div>
      </div>

      {/* ADD/EDIT MODULE MODAL */}
      {showModuleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card w-full max-w-lg rounded-3xl border border-border shadow-2xl p-8 space-y-6">
            <div>
              <h3 className="heading-card text-xl">
                {editingModule ? "Edit Checkpoint" : "Add Checkpoint"}
              </h3>
              <p className="text-xs text-muted-foreground mt-1">Specify checkpoint details and links to your learning materials.</p>
            </div>

            <form onSubmit={handleSaveModule} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Checkpoint Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1. Intro to Rust Memory Management"
                  name="title"
                  defaultValue={editingModule?.title || ""}
                  className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Description *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Learn about ownership, borrowing, and lifetimes."
                  name="description"
                  defaultValue={editingModule?.description || ""}
                  className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Resource URL (Destination) *</label>
                  <input
                    type="url"
                    required
                    placeholder="e.g. https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html"
                    name="link"
                    defaultValue={editingModule?.link || ""}
                    className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                  />
                </div>

                <div className="space-y-1.5 col-span-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Duration *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2 hours"
                    name="duration"
                    defaultValue={editingModule?.duration || ""}
                    className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/40">
                <button
                  type="button"
                  onClick={() => {
                    setShowModuleModal(false);
                    setEditingModule(null);
                  }}
                  className="h-10 px-4 rounded-xl border border-border text-foreground hover:bg-muted font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingModule}
                  className="h-10 px-5 bg-[#226CE0] hover:bg-[#334DAF] text-white font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50"
                >
                  {savingModule ? "Saving..." : editingModule ? "Update Checkpoint" : "Add Checkpoint"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
