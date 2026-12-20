"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import { secureFetch } from "@/lib/utils/csrf";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSafeExcerpt } from '@/lib/utils/blog';
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PenTool, Edit, Trash2, XCircle, Download, Send } from "lucide-react";
import toast from "react-hot-toast";
import RichTextEditor from "../RichTextEditor";
import { useDragAndDrop } from "@/lib/hooks/useDragAndDrop";
import Image from "next/image";

interface Blog {
  id: string;
  title: string;
  content: string;
  excerpt?: string;
  imageUrl?: string;
  tags?: string[];
  status: 'DRAFT' | 'PUBLISHED';
  createdAt: string;
}

export default function BlogManagement() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loadingBlogs, setLoadingBlogs] = useState(false);
  const [editingBlog, setEditingBlog] = useState<Blog | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [status, setStatus] = useState<Blog["status"]>("PUBLISHED");
  const [imageUrl, setImageUrl] = useState("");
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [blogContent, setBlogContent] = useState("");
  const submitInProgress = useRef(false);
  const uploadInProgress = useRef(false);
  const formRef = useRef<HTMLDivElement>(null);
  const busy = saving || uploadingImage;
  const previewUrl = imageUrl.trim();
  const showPreview = /^https?:\/\//i.test(previewUrl) && previewUrl !== failedPreviewUrl;

  const { isDragging, dragHandlers } = useDragAndDrop((files) => {
    const file = files[0];
    if (file) void uploadImage(file);
  });

  useEffect(() => {
    fetchBlogs();
  }, []);

  const fetchBlogs = async () => {
    setLoadingBlogs(true);
    try {
      const response = await fetch('/api/blog?pageSize=50');
      const data = await response.json();
      if (data.success) {
        setBlogs(data.data);
      }
    } catch {
      toast.error("Failed to load blogs");
    } finally {
      setLoadingBlogs(false);
    }
  };

  const handleDeleteBlog = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"?`)) {
      return;
    }

    try {
      const response = await secureFetch(`/api/blog/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        toast.success("Blog deleted successfully!");
        fetchBlogs();
      } else {
        const error = await response.json();
        toast.error(error.error?.message || "Failed to delete blog");
      }
    } catch {
      toast.error("Failed to delete blog");
    }
  };

  const loadForm = (blog: Blog | null) => {
    setEditingBlog(blog);
    setBlogContent(blog?.content ?? "");
    setImageUrl(blog?.imageUrl ?? "");
    setFailedPreviewUrl(null);
    setStatus(blog?.status ?? "PUBLISHED");
    setFormVersion(version => version + 1);
  };

  const openForm = (blog: Blog | null) => {
    loadForm(blog);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const uploadImage = async (file: File) => {
    if (uploadInProgress.current || submitInProgress.current) return;
    uploadInProgress.current = true;
    setUploadingImage(true);
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const response = await secureFetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, folder: "velonx/blog" }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        toast.error(data.error?.message || "Failed to upload image");
        return;
      }
      setImageUrl(data.data?.url || data.url);
      setFailedPreviewUrl(null);
      toast.success("Image uploaded successfully!");
    } catch {
      toast.error("Failed to upload image");
    } finally {
      uploadInProgress.current = false;
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitInProgress.current || uploadInProgress.current) return;

    const formData = new FormData(event.currentTarget);
    const title = String(formData.get("title") ?? "").trim();
    const excerpt = getSafeExcerpt({ content: blogContent }, 150);
    if (blogContent.trim().length < 10) {
      toast.error("Article content must be at least 10 characters");
      return;
    }

    const tags = String(formData.get("tags") ?? "").split(",").map(tag => tag.trim()).filter(Boolean);
    const fallback = editingBlog ? "Failed to update article" : status === "DRAFT" ? "Failed to save draft" : "Failed to publish article";
    submitInProgress.current = true;
    setSaving(true);
    try {
      const response = await secureFetch(editingBlog ? `/api/blog/${editingBlog.id}` : "/api/blog", {
        method: editingBlog ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content: blogContent, excerpt, imageUrl: imageUrl.trim() || null, tags, status }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        const message = typeof data.error === "string"
          ? data.error
          : data.error?.details?.errors?.[0]?.message || data.error?.message;
        toast.error(message || fallback);
        return;
      }
      toast.success(status === "DRAFT" ? "Draft saved" : editingBlog?.status === "PUBLISHED" ? "Article updated" : "Article published");
      loadForm(null);
      void fetchBlogs();
    } catch {
      toast.error(fallback);
    } finally {
      submitInProgress.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Blog Management List */}
      <Card className="bg-white border-0 shadow-2xl shadow-black/3 rounded-[48px] overflow-hidden">
        <CardHeader className="p-12 border-b border-gray-50">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="heading-card text-3xl mb-2">Manage Blog Posts</h3>
              <p className="text-gray-400">View, edit, and delete existing blog posts</p>
            </div>
            <Button
              onClick={() => openForm(null)}
              disabled={busy}
              className="h-12 px-6 bg-[#226CE0] hover:bg-[#334DAF] text-white font-bold rounded-xl"
            >
              <PenTool className="w-4 h-4 mr-2" />
              New Post
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-12">
          {loadingBlogs ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#226CE0] mx-auto mb-4"></div>
              <p className="text-gray-600">Loading blogs...</p>
            </div>
          ) : blogs.length === 0 ? (
            <div className="text-center py-12">
              <PenTool className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-400 text-lg font-bold">No blog posts yet</p>
              <p className="text-gray-400 text-sm mt-2">Create your first blog post to get started</p>
            </div>
          ) : (
            <div className="space-y-4">
              {blogs.map((blog) => (
                <div
                  key={blog.id}
                  className="bg-gray-50 rounded-2xl p-6 hover:bg-gray-100 transition-all"
                >
                  <div className="flex items-start gap-6">
                    {blog.imageUrl && (
                      <>
                        <Image
                          src={blog.imageUrl}
                          alt={blog.title}
                          unoptimized={blog.imageUrl.startsWith("http:")}
                          className="w-24 h-24 rounded-xl object-cover"
                         width={500} height={500} />
                      </>
                    )}
                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="heading-card text-lg mb-1">{blog.title}</h4>
                          <p className="text-sm text-gray-500">
                            {getSafeExcerpt(blog, 100)}
                          </p>
                        </div>
                        <Badge className={`${blog.status === 'PUBLISHED' ? 'bg-green-50 text-green-600' : 'bg-orange-50 text-orange-600'} border-0 font-bold`}>
                          {blog.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 mt-4">
                        <span className="text-xs text-gray-400">
                          {new Date(blog.createdAt).toLocaleDateString()}
                        </span>
                        {blog.tags && blog.tags.length > 0 && (
                          <div className="flex gap-2">
                            {blog.tags.slice(0, 3).map((tag: string, idx: number) => (
                              <span key={idx} className="text-xs bg-white px-2 py-1 rounded-lg text-gray-600">
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="ml-auto flex gap-2">
                          <button
                            type="button"
                            aria-label={`Edit ${blog.title}`}
                            onClick={() => openForm(blog)}
                            disabled={busy}
                            className="w-10 h-10 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-all"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${blog.title}`}
                            onClick={() => handleDeleteBlog(blog.id, blog.title)}
                            disabled={busy}
                            className="w-10 h-10 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Blog Form */}
      <div ref={formRef}>
        <Card className="bg-white border-0 shadow-2xl shadow-black/3 rounded-[48px] overflow-hidden">
          <CardHeader className="p-12 border-b border-gray-50">
            <h3 className="heading-card text-3xl mb-2">
              {editingBlog ? 'Edit Article' : 'Publish New Article'}
            </h3>
            <p className="text-gray-400">
              {editingBlog ? 'Update your blog post' : 'Content reaches over 5,000 community members.'}
            </p>
          </CardHeader>
          <CardContent className="p-12">
            <form key={formVersion} onSubmit={handleSubmit} aria-busy={saving}>
              <fieldset disabled={saving} className="space-y-8">
                {editingBlog && (
                  <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Edit className="w-5 h-5 text-blue-600" />
                      <span className="text-blue-600 font-bold">Editing: {editingBlog.title}</span>
                    </div>
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => loadForm(null)}
                      className="text-blue-600 hover:text-blue-800 font-bold text-sm"
                    >
                      Cancel Edit
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label htmlFor="blogTitle" className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Title</label>
                    <Input
                      id="blogTitle"
                      name="title"
                      required
                      minLength={3}
                      maxLength={200}
                      placeholder="Enter title..."
                      className="h-14 bg-gray-50 border-0 rounded-2xl"
                      defaultValue={editingBlog?.title || ''}
                    />
                  </div>
                  <div className="space-y-3">
                    <label htmlFor="blogTags" className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Tags</label>
                    <Input
                      id="blogTags"
                      name="tags"
                      placeholder="e.g., Technology, AI, Development"
                      className="h-14 bg-gray-50 border-0 rounded-2xl"
                      defaultValue={editingBlog?.tags?.join(', ') || ''}
                    />
                    <p className="text-xs text-gray-400 ml-1">Separate tags with commas</p>
                  </div>
                </div>

                <div className="space-y-3">
                  <label htmlFor="blogStatus" className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Status</label>
                  <select
                    id="blogStatus"
                    name="status"
                    required
                    className="flex h-14 w-full rounded-2xl border-0 bg-gray-50 px-6 py-2 text-sm focus:ring-2 focus:ring-[#226CE0] outline-none"
                    value={status}
                    onChange={event => setStatus(event.target.value as Blog["status"])}
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                  </select>
                </div>

                <div className="space-y-3">
                  <label htmlFor="blogCoverImage" className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Cover Image</label>
                  <p className="text-[11px] text-gray-400 ml-1 -mt-1">Max size: 5MB. Recommended aspect ratio: 16:9</p>
                  <div className="bg-gray-50 rounded-3xl p-6 space-y-4">
                    {showPreview && (
                      <div className="relative w-full h-48 rounded-2xl overflow-hidden bg-gray-200">
                        <Image
                          src={previewUrl}
                          unoptimized
                          alt="Blog cover preview"
                          width={500}
                          height={300}
                          className="w-full h-full object-cover"
                          onError={() => setFailedPreviewUrl(previewUrl)}
                        />
                        <button
                          type="button"
                          aria-label="Remove cover image"
                          disabled={uploadingImage}
                          onClick={() => setImageUrl("")}
                          className="absolute top-2 right-2 w-8 h-8 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center transition-all"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      </div>
                    )}

                    <div className="space-y-2">
                      <Input
                        id="blogCoverImage"
                        disabled={uploadingImage}
                        placeholder="Paste image URL here..."
                        className="h-12 bg-white border border-gray-200 rounded-xl"
                        value={imageUrl}
                        onChange={event => {
                          setImageUrl(event.target.value);
                          setFailedPreviewUrl(null);
                        }}
                      />
                      <p className="text-xs text-gray-400 ml-1">
                        Get free images from:
                        <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer" className="text-[#226CE0] hover:underline ml-1">Unsplash</a>,
                        <a href="https://pexels.com" target="_blank" rel="noopener noreferrer" className="text-[#226CE0] hover:underline ml-1">Pexels</a>, or
                        <a href="https://pixabay.com" target="_blank" rel="noopener noreferrer" className="text-[#226CE0] hover:underline ml-1">Pixabay</a>
                      </p>
                    </div>

                    <div className="relative">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        id="blogImageUpload"
                        disabled={uploadingImage}
                        onChange={event => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (file) void uploadImage(file);
                        }}
                      />
                      <label
                        htmlFor="blogImageUpload"
                        {...dragHandlers}
                        className={`flex items-center justify-center gap-2 h-12 bg-white border-2 border-dashed border-gray-300 hover:border-[#226CE0] rounded-xl cursor-pointer transition-all text-gray-600 hover:text-[#226CE0] font-medium ${uploadingImage ? 'opacity-50 cursor-not-allowed' : ''} ${isDragging ? 'border-[#226CE0] bg-[#226CE0]/10' : ''}`}
                      >
                        {uploadingImage ? (
                          <>
                            <div className="w-4 h-4 border-2 border-[#226CE0] border-t-transparent rounded-full animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Download className="w-4 h-4" />
                            {isDragging ? "Drop image here" : "Or click/drag to upload from computer"}
                          </>
                        )}
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Article Content</label>
                  <RichTextEditor
                    content={blogContent}
                    onChange={setBlogContent}
                    readOnly={saving}
                  />
                </div>
                <Button type="submit" disabled={busy} className="w-full h-16 bg-[#226CE0] hover:bg-[#334DAF] text-white font-black rounded-3xl text-lg shadow-xl shadow-[#226CE0]/20">
                  {saving ? "Saving…" : status === "DRAFT" ? "Save Draft" : editingBlog?.status === "PUBLISHED" ? "Update Article" : "Publish Live"}
                  <Send className="w-5 h-5 ml-2" />
                </Button>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
