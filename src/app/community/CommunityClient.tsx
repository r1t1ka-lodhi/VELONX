"use client";

import { secureFetch } from "@/lib/utils/csrf";
import { useState, useRef } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useCommunityGroups } from "@/lib/hooks/useCommunityGroups";
import { useCommunityPosts } from "@/lib/hooks/useCommunityPosts";
import { MAX_POST_IMAGES as MAX_IMAGES, useCommunityPostImages } from "@/lib/hooks/useCommunityPostImages";
import { CommentSection } from "@/components/community/CommentSection";
import { PostImageGallery } from "@/components/community/PostImageGallery";
import { CommunityGroupItemSkeleton } from "@/components/boneyard";
import type { CommunityPostData, CommunityGroupData } from "@/lib/types/community.types";
import { AvatarImage } from "@/components/responsive-image";
import { getProfileUrl } from "@/lib/utils/profile-url";
import { Loader2Icon, MessageSquare, ChevronUpIcon, ChevronDownIcon, Share2, Check, ImageIcon, Link as LinkIcon, X } from "lucide-react";
import toast from "react-hot-toast";
import Image from "next/image";
import { useCallback } from "react";

// Stable colors for initials avatars
const getAvatarStyle = (name: string) => {
  const colors = [
    { bg: "rgba(34, 108, 224, 0.12)", text: "#226CE0" },
    { bg: "rgba(240, 119, 26, 0.12)", text: "#F0771A" },
    { bg: "rgba(124, 58, 237, 0.12)", text: "#7C3AED" },
    { bg: "rgba(13, 148, 136, 0.12)", text: "#0D9488" },
    { bg: "rgba(219, 39, 119, 0.12)", text: "#DB2777" },
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
};

const getInitials = (name: string) => {
  if (!name) return "U";
  return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
};

// Local component for post card
function CommunityPostCard({
  post,
  currentUserId
}: {
  post: CommunityPostData;
  currentUserId?: string;
}) {
  const [showComments, setShowComments] = useState(false);
  const [localScore, setLocalScore] = useState(post.score !== undefined ? post.score : (post.upvotes - post.downvotes) || 0);
  const [isUpvoted, setIsUpvoted] = useState(false);
  const [copied, setCopied] = useState(false);

  const authorInitials = getInitials(post.authorName);
  const avatarStyle = getAvatarStyle(post.authorName);
  const authorProfileUrl = getProfileUrl(post.authorId, post.authorSlug);

  // Render post content with inline hashtags highlighted in blue.
  const renderContent = (content: string) =>
    content.split(/(#\w+)/g).map((part, i) =>
      /^#\w+$/.test(part)
        ? <span key={i} className="post-hashtag">{part}</span>
        : <span key={i}>{part}</span>
    );

  const handleVote = async () => {
    if (!currentUserId) {
      toast.error("You must be signed in to upvote");
      return;
    }

    const action = isUpvoted ? "remove" : "upvote";
    // Optimistic update
    setIsUpvoted(!isUpvoted);
    setLocalScore(prev => isUpvoted ? prev - 1 : prev + 1);

    try {
      const res = await secureFetch(`/api/community/posts/${post.id}/vote`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error?.message || "Failed to vote");

      if (data.data?.score !== undefined) {
        setLocalScore(data.data.score);
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to vote");
      // Revert optimistic update
      setIsUpvoted(isUpvoted);
      setLocalScore(prev => isUpvoted ? prev + 1 : prev - 1);
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Generate SEO friendly thread slug
    const slug = post.slug;

    const url = `${window.location.origin}/community/t/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Link copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="post-card">
      <div className="post-header">
        <div className="post-author">
          <Link
            href={authorProfileUrl}
            aria-label={`View ${post.authorName}'s profile`}
            className="shrink-0 rounded-full transition-opacity hover:opacity-80"
          >
            {post.authorImage ? (
              <AvatarImage
                src={post.authorImage}
                alt={post.authorName}
                size={44}
                className="author-avatar object-cover shrink-0"
              />
            ) : (
              <div className="author-avatar" style={{ backgroundColor: avatarStyle.bg, color: avatarStyle.text }}>
                {authorInitials}
              </div>
            )}
          </Link>
          <div className="author-info">
            <h3>
              <Link href={authorProfileUrl} className="hover:underline">
                {post.authorName}
              </Link>
            </h3>
            <p>Student Builder {post.authorCollege ? `from ${post.authorCollege}` : ''}</p>
          </div>
        </div>
        <div className="post-time">
          {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </div>
      </div>
      
      {/* Clickable link to the thread page for SEO discovery */}
      <Link href={`/community/t/${post.slug}`} className="block group">
        <div className="post-body group-hover:text-primary transition-colors cursor-pointer whitespace-pre-wrap">
          {renderContent(post.content)}
        </div>
      </Link>

      {/* Images */}
      {post.imageUrls && post.imageUrls.length > 0 && (
        <div className="mb-4">
          <PostImageGallery images={post.imageUrls} />
        </div>
      )}

      {/* Links */}
      {post.linkUrls && post.linkUrls.length > 0 && (
        <div className="space-y-2 mt-3 mb-4">
          {post.linkUrls.map((url, i) => (
            <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-2.5 bg-muted/50 rounded-lg text-sm hover:bg-muted transition-colors">
              <LinkIcon className="size-4 text-muted-foreground shrink-0" />
              <span className="flex-1 truncate text-primary font-medium">{url}</span>
            </a>
          ))}
        </div>
      )}
      
      <div className="post-actions">
        <button className={`post-action-btn ${isUpvoted ? 'active' : ''}`} onClick={handleVote}>
          <span>{isUpvoted ? "▲ Upvoted" : "▲ Upvote"}</span>
          <span className="upvote-count">{localScore}</span>
        </button>
        <button className={`post-action-btn ${showComments ? 'comment-btn-active' : ''}`} onClick={() => setShowComments(!showComments)}>
          <span>💬 Comments</span>
          <span>({post.commentCount || 0})</span>
        </button>
        <button className="post-action-btn" onClick={handleShare} style={{ marginLeft: "auto" }}>
          {copied ? (
            <>
              <Check className="size-3 text-emerald-500" />
              <span className="text-emerald-500">Copied</span>
            </>
          ) : (
            <>
              <Share2 className="size-3" />
              <span>Share</span>
            </>
          )}
        </button>
      </div>

      {showComments && (
        <div className="comments-wrapper open">
          <CommentSection postId={post.id} />
        </div>
      )}
    </div>
  );
}

interface CommunityClientProps {
  initialPosts: CommunityPostData[];
  initialGroups: CommunityGroupData[];
  totalPostsCount: number;
}

export default function CommunityClient({ initialPosts, initialGroups, totalPostsCount }: CommunityClientProps) {
  const { data: session } = useSession();

  const [activeGroupId, setActiveGroupId] = useState<string>("all");
  const [newPostContent, setNewPostContent] = useState("");

  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [linkUrls, setLinkUrls] = useState<string[]>([]);
  const [linkInput, setLinkInput] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const { uploadImages, isUploading: isUploadingImage } = useCommunityPostImages();
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_LINKS = 3;

  // Database hooks initialized with pre-fetched SSR data
  const { groups, isLoading: groupsLoading } = useCommunityGroups(initialGroups);
  const {
    posts,
    isLoading: postsLoading,
    createPost,
    isCreating,
    refetch
  } = useCommunityPosts({
    groupId: activeGroupId !== "all" ? activeGroupId : undefined,
    limit: 30,
    initialPosts: activeGroupId === "all" ? initialPosts : undefined
  });

  const uploadImageFiles = useCallback(async (files: FileList) => {
    if (isCreating || isUploadingImage) return;
    const uploadedUrls = await uploadImages(files, imageUrls.length);
    if (uploadedUrls.length) {
      setImageUrls(prev => [...prev, ...uploadedUrls]);
      toast.success(`${uploadedUrls.length} image(s) uploaded`);
    }
  }, [imageUrls.length, isCreating, isUploadingImage, uploadImages]);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.currentTarget.files;
    if (files?.length) void uploadImageFiles(files);
    event.currentTarget.value = "";
  };

  const handleImageDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDraggingImage(false);
    if (event.dataTransfer.files.length) void uploadImageFiles(event.dataTransfer.files);
  };

  const handleImageDragOver = useCallback((e: React.DragEvent) => {
    // Only react to file drags so text/link drags aren't hijacked.
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      setIsDraggingImage(true);
    }
  }, []);

  const handleImageDragLeave = useCallback((e: React.DragEvent) => {
    // Ignore leaves that bubble from child elements.
    if (e.currentTarget === e.target) setIsDraggingImage(false);
  }, []);

  const addLink = useCallback(() => {
    const trimmed = linkInput.trim();
    if (isCreating || !trimmed) return;
    if (linkUrls.length >= MAX_LINKS) { toast.error(`Max ${MAX_LINKS} links`); return; }
    try {
      const { protocol } = new URL(trimmed);
      if (protocol !== "https:" && protocol !== "http:") {
        toast.error("Enter an HTTP or HTTPS link");
        return;
      }
      setLinkUrls(prev => [...prev, trimmed]);
      setLinkInput("");
    } catch {
      toast.error("Please enter a valid URL (e.g., https://example.com)");
    }
  }, [isCreating, linkInput, linkUrls.length]);

  const totalDiscussionsCount = totalPostsCount;

  const handleCreatePost = async () => {
    if (!newPostContent.trim() || isUploadingImage) return;

    const created = await createPost({
      content: newPostContent.trim(),
      visibility: activeGroupId !== "all" ? "GROUP" : "PUBLIC",
      groupId: activeGroupId !== "all" ? activeGroupId : undefined,
      imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      linkUrls: linkUrls.length > 0 ? linkUrls : undefined
    });
    if (created) {
      setNewPostContent("");
      setImageUrls([]);
      setLinkUrls([]);
      setLinkInput("");
      setShowLinkInput(false);
      void refetch();
    }
  };

  return (
    <div className="community-page min-h-screen pt-24 pb-28 bg-background">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleImageUpload}
        className="hidden"
        disabled={isCreating || isUploadingImage || imageUrls.length >= MAX_IMAGES}
      />

      {/* Page Hero */}
      <header className="page-hero">
        <div className="page-hero-bg"></div>
        <div className="container">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 lg:gap-12">
            {/* Copy */}
            <div className="flex-1 min-w-0 max-w-2xl">
              <span className="section-label">COMMUNITY ENGINE</span>
              <h1 className="display-1">Connect &amp; <span className="gradient-text">Co-Build</span></h1>
              <p className="text-lead text-base md:text-lg max-w-xl mt-4">
                The public square for builders across India.
                Ask questions, join custom study groups, and learn out loud alongside 15,000+ tech students.
              </p>
            </div>

            {/* Illustration */}
            <div className="relative shrink-0 hidden lg:block lg:ml-auto w-85 xl:w-100">
              <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
                <div className="absolute -top-6 -right-6 w-28 h-28 opacity-25 bg-[radial-gradient(#F0771A_1.5px,transparent_1.5px)] bg-size-[14px_14px]" />
                <span className="absolute top-6 -left-6 w-3 h-3 rotate-45 rounded-[2px] bg-[#226CE0]/50" />
                <span className="absolute bottom-10 -left-9 w-2.5 h-2.5 rotate-45 rounded-[2px] bg-[#7C3AED]/45" />
              </div>

              <Image
                src="https://res.cloudinary.com/dypbafujn/image/upload/e_trim/v1785299616/community_sgnfdl.png"
                alt=""
                width={1328}
                height={871}
                quality={85}
                priority
                sizes="(min-width: 1280px) 400px, 340px"
                className="w-full h-auto select-none pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Grid Content */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="community-layout">
            
            {/* Left Sidebar: Specialized Groups */}
            <aside className="groups-sidebar">
              <div className="sidebar-title">Specialized Groups</div>
              
              <div 
                className={`group-item ${activeGroupId === "all" ? "active" : ""}`}
                onClick={() => { if (!isCreating && !isUploadingImage) setActiveGroupId("all"); }}
              >
                <span>🌐 All Discussions</span>
                <span className="group-count">{groupsLoading ? "..." : totalDiscussionsCount}</span>
              </div>

              {groupsLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <CommunityGroupItemSkeleton key={i} />
                ))
              ) : (
                groups && groups.map(group => (
                  <div 
                    key={group.id}
                    className={`group-item ${activeGroupId === group.id ? "active" : ""}`}
                    onClick={() => { if (!isCreating && !isUploadingImage) setActiveGroupId(group.id); }}
                  >
                    <span>💬 {group.name}</span>
                    <span className="group-count">{group.postCount || 0}</span>
                  </div>
                ))
              )}

              {/* Actions Divider */}
              <div style={{ height: "1px", background: "var(--border-subtle)", margin: "8px 0" }} />

              {/* Redirect Action Links */}
              <Link href="/community/groups" className="group-item" style={{ color: "var(--violet)", fontWeight: 700 }}>
                <span>🌐 Join a Group</span>
                <span>➜</span>
              </Link>
              
              {session ? (
                <Link href="/community/groups?create=true" className="group-item" style={{ color: "var(--accent)", fontWeight: 700 }}>
                  <span>➕ Create a Group</span>
                  <span>➜</span>
                </Link>
              ) : (
                <Link href="/auth/login?callbackUrl=/community/groups?create=true" className="group-item" style={{ color: "var(--accent)", fontWeight: 700 }}>
                  <span>➕ Create a Group</span>
                  <span>➜</span>
                </Link>
              )}
            </aside>

            {/* Center Column: Post Feed */}
            <main className="feed-container">
              
              {/* Create Post Card */}
              {session ? (
                <div
                  className={`create-post-card${isDraggingImage ? " is-dragging" : ""}`}
                  onDragOver={handleImageDragOver}
                  onDragLeave={handleImageDragLeave}
                  onDrop={handleImageDrop}
                >
                  <h2 style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "var(--space-md)", color: "var(--text-primary)" }}>
                    Share with the Community
                  </h2>
                  <textarea
                    value={newPostContent}
                    aria-label="Post content"
                    maxLength={5000}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    className="create-post-textarea"
                    placeholder="Share a recent win, drop a project Github link, or ask a question... Use #hashtags to tag your post."
                    disabled={isCreating}
                  />
                  {isDraggingImage && (
                    <div className="drop-overlay">
                      <ImageIcon className="size-6" />
                      <span>Drop images to upload</span>
                    </div>
                  )}

                  {/* Image Previews */}
                  {imageUrls.length > 0 && (
                    <div className="flex gap-2 flex-wrap mb-3 mt-3">
                      {imageUrls.map((url, i) => (
                        <div key={i} className="relative group size-16 rounded-lg overflow-hidden border border-border/50">
                          <Image src={url} alt={`Upload ${i + 1}`} className="w-full h-full object-cover" width={64} height={64} />
                          <button
                            type="button"
                            disabled={isCreating}
                            onClick={() => setImageUrls(prev => prev.filter((_, idx) => idx !== i))}
                            className="absolute top-0.5 right-0.5 p-0.5 bg-destructive text-white rounded-full opacity-100 transition-opacity"
                          >
                            <X className="size-2.5 text-white" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Link Previews */}
                  {linkUrls.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3 mt-3">
                      {linkUrls.map((url, i) => (
                        <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/50 rounded-full text-xs border border-border/30">
                          <LinkIcon className="size-3 text-muted-foreground" />
                          <span className="truncate max-w-50 text-primary">{url}</span>
                          <button type="button" disabled={isCreating} onClick={() => setLinkUrls(prev => prev.filter((_, idx) => idx !== i))} className="hover:text-destructive">
                            <X className="size-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Link Input */}
                  {showLinkInput && (
                    <div className="flex gap-2 mb-3 mt-3">
                      <input
                        type="url"
                        disabled={isCreating}
                        value={linkInput}
                        onChange={(e) => setLinkInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
                        placeholder="https://..."
                        className="flex-1 px-3 py-1.5 text-sm border border-border/50 rounded-full bg-muted/20 focus:outline-none focus:ring-1 focus:ring-ring"
                        autoFocus
                      />
                      <button type="button" className="btn btn-outline btn-sm rounded-full px-3 text-xs" onClick={addLink} disabled={isCreating || !linkInput.trim()}>
                        Add
                      </button>
                    </div>
                  )}

                  {/* Composer actions bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/30 mt-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm gap-1.5 text-muted-foreground hover:text-foreground h-8 px-2.5 rounded-full"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isCreating || isUploadingImage || imageUrls.length >= MAX_IMAGES}
                        title="Upload images (Max size: 5MB each, any aspect ratio)"
                      >
                        {isUploadingImage ? <Loader2Icon className="size-4 animate-spin" /> : <ImageIcon className="size-4" />}
                        <span className="text-xs">{imageUrls.length > 0 ? `${imageUrls.length}/${MAX_IMAGES}` : "Image"}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm gap-1.5 text-muted-foreground hover:text-foreground h-8 px-2.5 rounded-full"
                        onClick={() => setShowLinkInput(!showLinkInput)}
                        disabled={isCreating || linkUrls.length >= MAX_LINKS}
                      >
                        <LinkIcon className="size-4" />
                        <span className="text-xs">{linkUrls.length > 0 ? `${linkUrls.length}/${MAX_LINKS}` : "Link"}</span>
                      </button>
                    </div>
                    <div className="create-post-actions flex flex-1 sm:flex-none justify-end gap-2">
                      <button
                        onClick={handleCreatePost}
                        className="btn btn-primary btn-sm"
                        disabled={isCreating || isUploadingImage || !newPostContent.trim()}
                      >
                        {isCreating ? "Sharing..." : "Share Post 🚀"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="create-post-card flex flex-col items-center justify-center text-center p-6 gap-3">
                  <h2 style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--text-primary)" }}>
                    Share with the Community
                  </h2>
                  <p className="text-sm text-secondary">
                    Sign in to share a win, ask questions, or comment on discussions.
                  </p>
                  <Link href="/auth/login">
                    <button className="btn btn-primary btn-sm">Sign In to Share 🚀</button>
                  </Link>
                </div>
              )}

              {/* Feed Posts Dynamic Container */}
              <div className="feed-container">
                {postsLoading && posts.length === 0 ? (
                  <div className="text-center py-12">
                    <Loader2Icon className="animate-spin size-8 mx-auto text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mt-2">Loading discussions...</p>
                  </div>
                ) : posts.length === 0 ? (
                  <div className="text-center py-12 bg-card border border-border rounded-xl">
                    <MessageSquare className="size-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-muted-foreground">No discussions found in this group yet.</p>
                  </div>
                ) : (
                  posts.map(post => (
                    <CommunityPostCard
                      key={post.id}
                      post={post}
                      currentUserId={session?.user?.id}
                    />
                  ))
                )}
              </div>
            </main>

          </div>
        </div>
      </section>
    </div>
  );
}
