"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, X, Plus, Filter } from "lucide-react";
import GroupList from "@/components/community/GroupList";
import CreateGroupDialog from "@/components/community/CreateGroupDialog";
import { useCommunityGroups } from "@/lib/hooks/useCommunityGroups";
import type { CommunityGroupData } from "@/lib/types/community.types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface GroupsClientProps {
  initialGroups: CommunityGroupData[];
}

export default function GroupsClient({ initialGroups }: GroupsClientProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [privacyFilter, setPrivacyFilter] = useState<"all" | "public" | "private">("all");

  // Fetch groups with filters initialized by SSR initialGroups
  const { groups, isLoading, refetch, createGroup, joinGroup, requestJoinGroup, memberGroupIds, pendingRequestGroupIds } = useCommunityGroups(initialGroups);

  // Open Create Group dialog if redirect parameters are set
  useEffect(() => {
    if (searchParams?.get("create") === "true" && session) {
      const timer = setTimeout(() => setShowCreateDialog(true), 0);
      return () => clearTimeout(timer);
    }
  }, [searchParams, session]);

  // Filter groups based on search and privacy
  const filteredGroups = groups?.filter((group) => {
    const matchesSearch = !searchQuery.trim() ||
      group.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      group.description.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesPrivacy = privacyFilter === "all" ||
      (privacyFilter === "public" && !group.isPrivate) ||
      (privacyFilter === "private" && group.isPrivate);

    return matchesSearch && matchesPrivacy;
  }) || [];

  return (
    <div className="min-h-screen pt-24 bg-background">

      {/* Hero Section */}
      <section className="relative py-16 bg-background overflow-hidden">
        <div className="container mx-auto relative z-10 text-center">
          <div className="max-w-3xl mx-auto space-y-6">
            <h1
              className="text-4xl md:text-6xl text-foreground font-bold tracking-tight"
            >
              Community Groups
            </h1>
            <p
              className="text-muted-foreground text-xl max-w-2xl mx-auto"
            >
              Create or join groups around shared interests. Build communities, share posts, and collaborate with like-minded learners.
            </p>

            {/* Search Bar */}
            <div className="w-full max-w-md mx-auto pt-2 md:pt-4">
              <div className="relative">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Search groups by name or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-12 py-3 md:py-4 rounded-full bg-card border-2 border-border outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] text-foreground placeholder:text-muted-foreground transition-all shadow-sm hover:shadow-md focus:shadow-lg"
                  aria-label="Search groups"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="h-px bg-border" />

      {/* Filters and Actions */}
      <section className="py-8 bg-background">
        <div className="container mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Filter */}
            <div className="flex items-center gap-3">
              <Filter className="w-5 h-5 text-muted-foreground" />
              <Select value={privacyFilter} onValueChange={(value: any) => setPrivacyFilter(value)}>
                <SelectTrigger className="w-45">
                  <SelectValue placeholder="Filter by privacy" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Groups</SelectItem>
                  <SelectItem value="public">Public Only</SelectItem>
                  <SelectItem value="private">Private Only</SelectItem>
                </SelectContent>
              </Select>

              {(searchQuery || privacyFilter !== "all") && (
                <Badge variant="secondary" className="gap-2">
                  {filteredGroups.length} {filteredGroups.length === 1 ? 'group' : 'groups'}
                </Badge>
              )}
            </div>

            {/* Create Group Button */}
            {session && (
              <Button
                onClick={() => setShowCreateDialog(true)}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Create Group
              </Button>
            )}
          </div>
        </div>
      </section>

      <div className="h-px bg-border" />

      {/* Groups List */}
      <section className="py-12 bg-background">
        <div className="container mx-auto">
          <GroupList
            groups={filteredGroups}
            isLoading={isLoading}
            memberGroupIds={memberGroupIds}
            pendingRequestGroupIds={pendingRequestGroupIds}
            onJoinGroup={async (groupId) => {
              if (!session) {
                router.push('/auth/login');
                return;
              }
              await joinGroup(groupId);
              refetch();
            }}
            onRequestJoinGroup={async (groupId) => {
              if (!session) {
                router.push('/auth/login');
                return;
              }
              await requestJoinGroup(groupId);
            }}
            onViewDetails={(group) => router.push(`/community/groups/${group.id}`)}
            onCreateGroup={() => setShowCreateDialog(true)}
          />
        </div>
      </section>

      {/* Create Group Dialog */}
      <CreateGroupDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreateGroup={async data => Boolean(await createGroup(data))}
      />
    </div>
  );
}
