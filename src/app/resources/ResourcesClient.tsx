'use client';

import { useFormSubmit } from "@/lib/hooks/useFormSubmit";
import * as React from 'react';
import { Suspense } from 'react';
import Image from 'next/image';
import { Search, X, Compass, FileText } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import {
  ResourcesGrid,
  Pagination,
  FilterPanel,
  PathCard,
  PathDetailHub,
  ResourceCard
} from '@/components/resources';
import { useResources } from '@/lib/hooks/useResources';
import { useResourceFilters } from '@/lib/hooks/useResourceFilters';
import { ResourceCategory, ResourceType } from '@/lib/types/resources.types';
import { ScreenReaderAnnouncer } from '@/components/screen-reader-announcer';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';
import { secureFetch } from '@/lib/utils/csrf';
import { resourcesApi } from '@/lib/api/client';
import type { Resource } from '@/lib/api/types';

function ResourcesPage() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Tab State
  const [activeTab, setActiveTab] = React.useState<'paths' | 'references'>(() => {
    return searchParams.get('tab') === 'paths' ? 'paths' : 'references';
  });

  // Shared Resource Deep-linking State
  const [sharedResource, setSharedResource] = React.useState<Resource | null>(null);
  const [loadingSharedResource, setLoadingSharedResource] = React.useState(false);

  // Sync tab and deep-linked resource from URL if present
  React.useEffect(() => {
    const tabParam = searchParams.get('tab');
    const idParam = searchParams.get('id');

    if (idParam) {
      setActiveTab('references');
      // Fetch the specific shared resource if not already fetched or different
      if (!sharedResource || sharedResource.id !== idParam) {
        setLoadingSharedResource(true);
        resourcesApi.getById(idParam)
          .then((res) => {
            if (res.success && res.data) {
              setSharedResource(res.data);
            } else {
              toast.error("Shared resource not found.");
            }
          })
          .catch((err) => {
            console.error("Failed to load shared resource:", err);
            toast.error("Failed to load shared resource.");
          })
          .finally(() => {
            setLoadingSharedResource(false);
          });
      }
    } else {
      setSharedResource(null);
      if (tabParam === 'references' || tabParam === 'paths') {
        setActiveTab(tabParam);
      }
    }
  }, [searchParams, sharedResource]);

  // Drilldown Learning Path State
  const [activePathId, setActivePathId] = React.useState<string | null>(null);
  const [learningPaths, setLearningPaths] = React.useState<any[]>([]);
  const [loadingPaths, setLoadingPaths] = React.useState(false);
  const [selectedPath, setSelectedPath] = React.useState<any | null>(null);
  const [loadingPathDetails, setLoadingPathDetails] = React.useState(false);
  const [showCreateModal, setShowCreateModal] = React.useState(false);
  const [creatingPath, setCreatingPath] = React.useState(false);
  const [pathFilter, setPathFilter] = React.useState<'all' | 'official' | 'custom'>('all');

  const { submit: handleCreatePath } = useFormSubmit(async (e: React.FormEvent<HTMLFormElement>) => {
    setCreatingPath(true);
    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await secureFetch('/api/learning-paths', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: formData.get('title'),
          description: formData.get('description'),
          level: formData.get('level'),
          duration: formData.get('duration'),
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success("Custom roadmap created successfully! 🎉");
        setShowCreateModal(false);
        form.reset();
        fetchPaths();
      } else {
        throw new Error(data.error?.message || "Failed to create roadmap");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create roadmap");
    } finally {
      setCreatingPath(false);
    }
  });

  // Screen reader announcements
  const [announcement, setAnnouncement] = React.useState('');

  // Use resource filters hook for state management with URL sync
  const {
    filters,
    setSearch,
    toggleCategory,
    toggleType,
    clearAllFilters,
    setPage,
  } = useResourceFilters();

  // Fetch resources from API with current filters
  const {
    resources,
    pagination,
    isLoading,
    error,
    retry,
  } = useResources({
    search: filters.search,
    category: filters.categories[0], // API currently supports single category
    type: filters.types[0], // API currently supports single type
    page: filters.page,
    pageSize: filters.pageSize,
  });

  // Track if retry is in progress
  const [isRetrying, setIsRetrying] = React.useState(false);

  // Track if any filters are active (needed for ResourcesGrid)
  const hasActiveFilters = React.useMemo(() => {
    return !!(
      filters.search ||
      filters.categories.length > 0 ||
      filters.types.length > 0
    );
  }, [filters.search, filters.categories.length, filters.types.length]);

  // Fetch all learning paths
  const fetchPaths = React.useCallback(async () => {
    setLoadingPaths(true);
    try {
      const response = await fetch('/api/learning-paths');
      const data = await response.json();
      if (data.success) {
        setLearningPaths(data.data);
      }
    } catch (err) {
      console.error("Failed to fetch paths:", err);
    } finally {
      setLoadingPaths(false);
    }
  }, []);

  // Fetch single path details
  const fetchPathDetails = React.useCallback(async (id: string) => {
    setLoadingPathDetails(true);
    try {
      const response = await fetch(`/api/learning-paths/${id}`);
      const data = await response.json();
      if (data.success) {
        setSelectedPath(data.data);
      }
    } catch (err) {
      console.error("Failed to fetch path details:", err);
      toast.error("Failed to load path details");
    } finally {
      setLoadingPathDetails(false);
    }
  }, []);

  React.useEffect(() => {
    if (activeTab === 'paths') {
      fetchPaths();
    }
  }, [activeTab, fetchPaths]);

  React.useEffect(() => {
    if (activePathId) {
      fetchPathDetails(activePathId);
    } else {
      setSelectedPath(null);
    }
  }, [activePathId, fetchPathDetails]);

  // Announce loading state changes
  React.useEffect(() => {
    if (activeTab === 'references') {
      if (isLoading) {
        setAnnouncement('Loading resources...');
      } else if (error) {
        setAnnouncement('Error loading resources. Please try again.');
      } else if (resources && resources.length > 0) {
        const count = resources.length;
        const total = pagination?.totalCount || count;
        setAnnouncement(`Loaded ${count} of ${total} resources`);
      } else if (resources && resources.length === 0) {
        setAnnouncement('No resources found');
      }
    } else {
      if (loadingPaths) {
        setAnnouncement('Loading learning paths...');
      } else if (learningPaths && learningPaths.length > 0) {
        setAnnouncement(`Loaded ${learningPaths.length} learning paths`);
      }
    }
  }, [isLoading, error, resources, pagination?.totalCount, activeTab, loadingPaths, learningPaths]);

  // Handle search change
  const handleSearchChange = React.useCallback(
    (value: string) => {
      setSearch(value);
    },
    [setSearch]
  );

  // Handle category toggle
  const handleCategoryToggle = React.useCallback(
    (category: ResourceCategory) => {
      toggleCategory(category);
    },
    [toggleCategory]
  );

  // Handle type toggle
  const handleTypeToggle = React.useCallback(
    (type: ResourceType) => {
      toggleType(type);
    },
    [toggleType]
  );

  // Handle page change
  const handlePageChange = React.useCallback(
    (page: number) => {
      setPage(page);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setPage]
  );

  // Handle retry after error
  const handleRetry = React.useCallback(async () => {
    setIsRetrying(true);
    try {
      await retry();
    } finally {
      setIsRetrying(false);
    }
  }, [retry]);

  return (
    <div className="min-h-screen pt-24 bg-background">
      {/* Screen Reader Announcements */}
      <ScreenReaderAnnouncer message={announcement} politeness="polite" />

      {/* Page Hero */}
      <header className="relative pt-10 pb-10 md:pt-12 md:pb-14 bg-background overflow-hidden" aria-labelledby="page-title">
        <div className="container mx-auto relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-10 lg:gap-12">
            {/* Copy */}
            <div className="flex-1 min-w-0 max-w-2xl">
              <span className="p-section-label">STUDENT ECOSYSTEM</span>
              <h1 id="page-title" className="p-display-1">
                Tech <span className="gradient-text font-black">Guides</span>
              </h1>
              <p className="text-muted-foreground max-w-150 mt-4 text-base md:text-lg leading-relaxed">
                Accelerate your engineering journey. Follow structured <strong className="text-[#226CE0] dark:text-blue-400">Learning Paths</strong> to earn certified credentials, or access developer <strong className="text-[#8B5CF6] dark:text-purple-400">Quick References</strong>.
              </p>
            </div>

            {/* Illustration */}
            <div className="relative shrink-0 hidden lg:block lg:ml-auto w-95 xl:w-110 2xl:w-120">
              <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
                <div className="absolute -top-6 right-0 w-28 h-28 opacity-25 bg-[radial-gradient(#F0771A_1.5px,transparent_1.5px)] bg-size-[14px_14px]" />
                <span className="absolute top-4 -left-4 w-3 h-3 rotate-45 rounded-[2px] bg-[#226CE0]/50" />
                <span className="absolute bottom-8 -left-8 w-2.5 h-2.5 rotate-45 rounded-[2px] bg-[#7C3AED]/45" />
              </div>

              <Image
                src="https://res.cloudinary.com/dypbafujn/image/upload/e_trim/v1785275382/aca_odidni.png"
                alt=""
                width={1263}
                height={688}
                quality={85}
                priority
                sizes="(min-width: 1536px) 480px, (min-width: 1280px) 440px, 380px"
                className="w-full h-auto select-none pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Tab Switcher Navigation */}
      <nav className="bg-background border-b border-border/40 pb-6 mb-8" aria-label="Resource view tabs">
        <div className="container mx-auto flex justify-start">
          <div className="bg-muted/40 p-1.5 rounded-2xl border border-border/60 flex gap-2" role="tablist" aria-label="Resource sections">
            <button
              role="tab"
              id="tab-paths"
              aria-selected={activeTab === 'paths'}
              aria-controls="tabpanel-paths"
              onClick={() => {
                setActiveTab('paths');
                setActivePathId(null);
                router.push(`${pathname}?tab=paths`, { scroll: false });
              }}
              className={cn(
                "px-6 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer",
                activeTab === 'paths'
                  ? "bg-[#1A234A] text-white shadow-md"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <Compass className="w-4 h-4" />
              Learning Paths
            </button>
            <button
              role="tab"
              id="tab-references"
              aria-selected={activeTab === 'references'}
              aria-controls="tabpanel-references"
              onClick={() => {
                setActiveTab('references');
                setActivePathId(null);
                router.push(`${pathname}?tab=references`, { scroll: false });
              }}
              className={cn(
                "px-6 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer",
                activeTab === 'references'
                  ? "bg-[#1A234A] text-white shadow-md"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              <FileText className="w-4 h-4" />
              Quick References
            </button>
          </div>
        </div>
      </nav>

      {/* Interactive Main Body Content */}
      <main className="pb-20 bg-background">
        <div className="container mx-auto">
          
          {activeTab === 'references' ? (
            <div role="tabpanel" id="tabpanel-references" aria-labelledby="tab-references">
              {/* ========================================== */}
              {/* QUICK REFERENCES VIEW (CHEAT SHEETS / DOWNLOADS) */}
              {/* ========================================== */}
              {loadingSharedResource ? (
              <div className="text-center py-24">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#8B5CF6] mx-auto mb-4"></div>
                <p className="text-muted-foreground text-sm">Loading shared reference...</p>
              </div>
            ) : sharedResource ? (
              <div className="flex flex-col items-center justify-center py-12 max-w-xl mx-auto text-center animate-fade-in">
                <div className="mb-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8B5CF6]/10 text-[#8B5CF6] dark:bg-[#8B5CF6]/20 dark:text-purple-300 font-extrabold text-[10px] uppercase tracking-wider">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Shared Reference Guide</span>
                </div>
                <h2 className="text-xl font-bold text-foreground mb-2">
                  {sharedResource.title}
                </h2>
                <p className="text-muted-foreground text-sm mb-8 max-w-md leading-relaxed">
                  You are viewing a shared reference guide. Check out its details below or browse our full index.
                </p>

                <div className="w-full max-w-sm text-left mb-10">
                  <ResourceCard resource={sharedResource} />
                </div>

                <button
                  onClick={() => {
                    setSharedResource(null);
                    // Clear the query parameter from URL
                    const params = new URLSearchParams(window.location.search);
                    params.delete('id');
                    const queryString = params.toString();
                    router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
                  }}
                  className="px-6 py-2.5 bg-[#1A234A] hover:bg-[#226CE0] text-white font-bold rounded-xl transition-all text-xs cursor-pointer shadow-sm"
                >
                  Explore All Guides & Roadmaps
                </button>
              </div>
            ) : (
              <>
                {/* Section Heading for SEO — visible h2 for Quick References */}
                <h2 className="text-lg font-bold text-foreground mb-6">
                  Quick Reference Guides
                </h2>

                {/* Search & Filters */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                  <div className="relative flex-1 md:max-w-md">
                    <label htmlFor="resource-search" className="sr-only">Search resources</label>
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      id="resource-search"
                      type="text"
                      placeholder="Search resources, cheat sheets, PDF guides..."
                      value={filters.search || ''}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      className="w-full pl-11 pr-10 py-2.5 rounded-full bg-card border border-border outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] text-sm text-foreground placeholder:text-muted-foreground transition-all shadow-sm"
                    />
                    {filters.search && (
                      <button
                        onClick={() => handleSearchChange('')}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <FilterPanel
                      selectedCategories={filters.categories}
                      selectedTypes={filters.types}
                      onCategoryToggle={handleCategoryToggle}
                      onTypeToggle={handleTypeToggle}
                      onClearAll={clearAllFilters}
                      resourceCount={pagination?.totalCount}
                    />
                  </div>
                </div>

                {/* Grid Section */}
                <ResourcesGrid
                  resources={resources || []}
                  isLoading={isLoading}
                  error={error}
                  hasActiveFilters={hasActiveFilters}
                  onRetry={handleRetry}
                  onClearFilters={clearAllFilters}
                  isRetrying={isRetrying}
                />

                {/* Pagination Section */}
                {pagination && pagination.totalPages > 1 && (
                  <section className="py-8 bg-background border-t border-border/30 mt-8">
                    <Pagination
                      currentPage={filters.page}
                      totalPages={pagination.totalPages}
                      onPageChange={handlePageChange}
                    />
                  </section>
                )}
              </>
            )}
            </div>
          ) : (
            // ==========================================
            // LEARNING PATHS ROADMAPS & CHECKPOINTS VIEW
            // ==========================================
            <div role="tabpanel" id="tabpanel-paths" aria-labelledby="tab-paths">
            <>
              {activePathId ? (
                // Drilldown Roadmap Hub
                loadingPathDetails || !selectedPath ? (
                  <div className="flex items-center justify-center py-24">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#226CE0]"></div>
                  </div>
                ) : (
                  <PathDetailHub
                    path={selectedPath}
                    onBack={() => setActivePathId(null)}
                    onRefresh={() => fetchPathDetails(activePathId)}
                    studentName={session?.user?.name || "A Velonx Student"}
                    currentUserId={session?.user?.id}
                    isAdmin={session?.user?.role === 'ADMIN'}
                  />
                )
              ) : (
                // Top-level Roadmaps Listing Grid
                <>
                  {session?.user && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                      {/* Left: Filter Switcher Card */}
                      <div className="flex gap-1.5 bg-card border border-border/40 p-1 rounded-xl w-full sm:w-auto shadow-xs">
                        <button
                          onClick={() => setPathFilter('all')}
                          className={cn(
                            "flex-1 sm:flex-initial py-1.5 px-4 rounded-lg text-xs font-bold transition-all cursor-pointer border",
                            pathFilter === 'all'
                              ? "bg-muted text-foreground border-border/30 shadow-xs"
                              : "text-muted-foreground hover:text-foreground border-transparent hover:bg-muted/30"
                          )}
                        >
                          All ({learningPaths.length})
                        </button>
                        <button
                          onClick={() => setPathFilter('official')}
                          className={cn(
                            "flex-1 sm:flex-initial py-1.5 px-4 rounded-lg text-xs font-bold transition-all cursor-pointer border",
                            pathFilter === 'official'
                              ? "bg-muted text-foreground border-border/30 shadow-xs"
                              : "text-muted-foreground hover:text-foreground border-transparent hover:bg-muted/30"
                          )}
                        >
                          Official ({learningPaths.filter(p => !p.creatorId).length})
                        </button>
                        <button
                          onClick={() => setPathFilter('custom')}
                          className={cn(
                            "flex-1 sm:flex-initial py-1.5 px-4 rounded-lg text-xs font-bold transition-all cursor-pointer border",
                            pathFilter === 'custom'
                              ? "bg-muted text-foreground border-border/30 shadow-xs"
                              : "text-muted-foreground hover:text-foreground border-transparent hover:bg-muted/30"
                          )}
                        >
                          Custom ({learningPaths.filter(p => !!p.creatorId).length})
                        </button>
                      </div>

                      {/* Right: Create Custom Roadmap Button Card */}
                      <div className="flex items-center bg-card border border-border/40 p-1 rounded-xl w-full sm:w-auto shadow-xs">
                        <button
                          onClick={() => setShowCreateModal(true)}
                          className="group shrink-0 h-9 px-4 bg-linear-to-r from-[#226CE0] to-[#8B5CF6] hover:from-[#334DAF] hover:to-[#7C3AED] text-white font-bold rounded-lg transition-all duration-300 flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-indigo-500/20 hover:-translate-y-0.5 active:translate-y-0 text-xs w-full sm:w-auto justify-center"
                        >
                          <Compass className="w-4 h-4 group-hover:rotate-45 transition-transform duration-500" />
                          <span>Create Custom Roadmap</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {loadingPaths ? (
                    <div className="text-center py-20">
                      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#226CE0] mx-auto mb-4"></div>
                      <p className="text-muted-foreground text-sm">Loading roadmaps...</p>
                    </div>
                  ) : (() => {
                    const filteredPaths = learningPaths.filter(p => {
                      if (pathFilter === 'official') return !p.creatorId;
                      if (pathFilter === 'custom') return !!p.creatorId;
                      return true;
                    });

                    if (filteredPaths.length === 0) {
                      return (
                        <div className="text-center py-20 max-w-sm mx-auto space-y-3">
                          <Compass className="w-16 h-16 text-zinc-300 mx-auto animate-pulse" />
                          <h3 className="heading-card text-lg">No roadmaps found</h3>
                          <p className="text-xs text-muted-foreground">
                            {pathFilter === 'custom'
                              ? "You haven't created any custom roadmaps yet."
                              : "No structured roadmaps fit the selected criteria."}
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {filteredPaths.map((path) => (
                          <PathCard
                            key={path.id}
                            path={path}
                            onSelect={(id) => setActivePathId(id)}
                          />
                        ))}
                      </div>
                    );
                  })()}
                </>
              )}
            </>
            </div>
          )}

          {/* CREATE CUSTOM ROADMAP MODAL */}
          {showCreateModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
              <div className="bg-card w-full max-w-lg rounded-3xl border border-border shadow-2xl p-8 space-y-6">
                <div>
                  <h3 className="heading-card text-xl">Create Custom Roadmap</h3>
                  <p className="text-xs text-muted-foreground mt-1">Design your own learning path. This path will be private and only visible to you.</p>
                </div>
                
                <form onSubmit={handleCreatePath} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Roadmap Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. My Backend Engineering Path"
                      name="title"
                      className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Description *</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="What is your goal for this custom path?"
                      name="description"
                      className="w-full p-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow] resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Difficulty Level</label>
                      <select
                        name="level"
                        className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                      </select>
                    </div>
                    
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">Duration</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 4 Weeks"
                        name="duration"
                        className="w-full h-10 px-3 bg-muted border border-border rounded-xl text-xs text-foreground font-medium outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] transition-[color,box-shadow]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/40">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="h-10 px-4 rounded-xl border border-border text-foreground hover:bg-muted font-bold text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingPath}
                      className="h-10 px-5 bg-[#226CE0] hover:bg-[#334DAF] text-white font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50"
                    >
                      {creatingPath ? "Creating..." : "Create Roadmap"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}

export default function ResourcesClient() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Search className="w-16 h-16 mx-auto mb-4 animate-pulse text-primary" />
          <p className="text-lg text-muted-foreground">Loading resources...</p>
        </div>
      </div>
    }>
      <ResourcesPage />
    </Suspense>
  );
}
