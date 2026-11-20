"use client";

import { Dispatch, SetStateAction, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LibraryBig, PanelLeft, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { type AuthUser } from "@/hooks/use-auth";
import { DbPlaylist } from "@/types/playlist-db";
import {
    clearSidebarPlaylistRequest,
    getCachedSidebarPlaylists,
    getSidebarPlaylistRequest,
    mergeSidebarPlaylists,
    removeSidebarPlaylist,
    setCachedSidebarPlaylists,
    setSidebarPlaylistRequest,
    SIDEBAR_PLAYLISTS_UPDATED_EVENT,
} from "@/lib/sidebar/playlists";
import Footer from "../layout/Footer";
import SidebarItem from "./SidebarItem";
import SidebarSkeleton from "./SidebarSkeleton";

type Playlist = {
    id: string;
    youtube_playlist_id: string;
    title: string | null;
    thumbnail: string | null;
};

type SidebarProps = {
    user: AuthUser | null;
    loading: boolean;
    mobileOpen: boolean;
    setMobileOpen: (open: boolean) => void;
    collapsed: boolean;
    setCollapsed: Dispatch<SetStateAction<boolean>>;
    onNavigateAction: () => void;
};

type SidebarContentProps = {
    user: AuthUser | null;
    authLoading: boolean;
    loading: boolean;
    query: string;
    setQuery: (value: string) => void;
    playlists: Playlist[];
    filteredPlaylists: Playlist[];
    pathname: string | null;
    collapsed?: boolean;
    onSearchButtonClick?: () => void;
    onNavigateAction: () => void;
    onLogin: () => void;
};

function SidebarContent({
    user,
    authLoading,
    loading,
    query,
    setQuery,
    playlists,
    filteredPlaylists,
    pathname,
    collapsed,
    onSearchButtonClick,
    onNavigateAction,
    onLogin,
}: SidebarContentProps) {
    if (!user && !authLoading) {
        if (collapsed) {
            return null;
        }

        return (
            <div className="flex flex-1 min-h-0 items-center justify-center px-4 py-6">
                <div className="w-full max-w-sm rounded-none bg-muted/20 p-5 text-center shadow-sm">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-none bg-primary/10 text-primary">
                        <LibraryBig className="h-6 w-6" />
                    </div>
                    <h2 className="text-base font-semibold">Welcome</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Log in to save playlists, track progress, and sync
                        across devices.
                    </p>

                    <Button className="mt-4 w-full" onClick={onLogin}>
                        Login to get started
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <>
            <div className="p-2.5 pr-12 md:pr-2.5">
                {collapsed ? (
                    <div className="flex w-full items-center justify-start">
                        <TooltipProvider delayDuration={100}>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-10 w-10"
                                        aria-label="Expand sidebar to search playlists"
                                        onClick={onSearchButtonClick}
                                    >
                                        <Search className="h-4 w-4" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent side="right">
                                    Search playlists
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                ) : (
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search playlists..."
                            className="h-10 rounded-none bg-muted/30 pl-9"
                        />
                    </div>
                )}

                {!collapsed && query ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                        {filteredPlaylists.length} match
                        {filteredPlaylists.length === 1 ? "" : "es"}
                    </p>
                ) : null}
            </div>

            <ScrollArea className="flex-1 min-h-0 w-full [&>div>div]:!block [&>div>div]:!min-w-0">
                <div className="w-full min-w-0 px-2 py-3 overscroll-contain">
                    {loading && <SidebarSkeleton />}

                    {!loading && playlists.length === 0 && user && (
                        <div
                            className={cn(
                                "rounded-none px-4 py-6 text-sm text-muted-foreground",
                                collapsed && "sr-only",
                            )}
                        >
                            No playlists yet
                        </div>
                    )}

                    {!loading &&
                        filteredPlaylists.map((pl) => {
                            const href = `/${pl.youtube_playlist_id}`;
                            const active = pathname === href;

                            return (
                                <SidebarItem
                                    key={pl.id}
                                    title={pl.title ?? pl.youtube_playlist_id}
                                    href={href}
                                    active={active}
                                    thumbnail={pl.thumbnail}
                                    collapsed={collapsed}
                                    onClickAction={onNavigateAction}
                                    youtubePlaylistId={pl.youtube_playlist_id}
                                    userId={user?.id}
                                />
                            );
                        })}

                    {!loading && filteredPlaylists.length === 0 && query && (
                        <div
                            className={cn(
                                "rounded-none px-4 py-6 text-sm text-muted-foreground",
                                collapsed && "sr-only",
                            )}
                        >
                            No matching playlists
                        </div>
                    )}
                </div>
            </ScrollArea>

            <div
                className={cn("bg-muted/20 px-4 py-4", collapsed && "sr-only")}
            >
                <Footer />
            </div>
        </>
    );
}

export default function Sidebar({
    user,
    loading: authLoading,
    mobileOpen,
    setMobileOpen,
    collapsed,
    setCollapsed,
    onNavigateAction,
}: SidebarProps) {
    const pathname = usePathname();
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [query, setQuery] = useState("");

    const filteredPlaylists = playlists.filter((pl) =>
        (pl.title ?? pl.youtube_playlist_id)
            .toLowerCase()
            .includes(query.toLowerCase()),
    );

    const loginAction = useMemo(
        () => () => {
            onNavigateAction();
            setMobileOpen(false);
            router.push("/login");
        },
        [onNavigateAction, router, setMobileOpen],
    );

    useEffect(() => {
        if (authLoading) return;

        if (!user) {
            setPlaylists([]);
            setLoading(false);
            return;
        }

        const userId = user.id;

        const cachedPlaylists = getCachedSidebarPlaylists(userId);
        if (cachedPlaylists) {
            setPlaylists(cachedPlaylists);
            setLoading(false);
            return;
        }

        async function load() {
            const pendingRequest = getSidebarPlaylistRequest(userId);

            if (pendingRequest) {
                const data = await pendingRequest;
                const merged = mergeSidebarPlaylists(
                    getCachedSidebarPlaylists(userId) ?? [],
                    data,
                );
                setCachedSidebarPlaylists(userId, merged);
                setPlaylists(merged);
                setLoading(false);
                return;
            }

            const request = fetch("/api/playlists")
                .then((res) => res.json())
                .then((data: DbPlaylist[]) => {
                    const merged = mergeSidebarPlaylists(
                        getCachedSidebarPlaylists(userId) ?? [],
                        data,
                    );
                    setCachedSidebarPlaylists(userId, merged);
                    clearSidebarPlaylistRequest(userId);
                    return merged;
                })
                .catch((error) => {
                    clearSidebarPlaylistRequest(userId);
                    throw error;
                });

            setSidebarPlaylistRequest(userId, request);

            const data = await request;
            setPlaylists(data);
            setLoading(false);
        }

        setLoading(true);
        void load();
    }, [user, authLoading]);

    useEffect(() => {
        if (!user?.id) return;

        const currentUserId = user.id;

        function handlePlaylistsUpdated(event: Event) {
            const customEvent = event as CustomEvent<{ userId?: string }>;

            if (customEvent.detail?.userId !== currentUserId) {
                return;
            }

            const cachedPlaylists = getCachedSidebarPlaylists(currentUserId);
            if (!cachedPlaylists) return;

            setPlaylists(cachedPlaylists);
            setLoading(false);
        }

        function handlePlaylistDeleted(event: Event) {
            const customEvent = event as CustomEvent<{
                userId?: string;
                youtubePlaylistId?: string;
                wasActive?: boolean;
                href?: string;
            }>;

            if (
                customEvent.detail?.userId !== currentUserId ||
                !customEvent.detail?.youtubePlaylistId
            ) {
                return;
            }

            const { youtubePlaylistId, wasActive, href } = customEvent.detail;

            removeSidebarPlaylist(currentUserId, youtubePlaylistId);

            if (wasActive && href && pathname === href) {
                router.push("/");
            }
        }

        window.addEventListener(
            SIDEBAR_PLAYLISTS_UPDATED_EVENT,
            handlePlaylistsUpdated,
        );
        window.addEventListener(
            "sidebar:playlist-deleted",
            handlePlaylistDeleted,
        );

        return () => {
            window.removeEventListener(
                SIDEBAR_PLAYLISTS_UPDATED_EVENT,
                handlePlaylistsUpdated,
            );
            window.removeEventListener(
                "sidebar:playlist-deleted",
                handlePlaylistDeleted,
            );
        };
    }, [user?.id, pathname, router]);

    return (
        <>
            <aside
                id="tour-sidebar"
                className={cn(
                    "hidden md:flex md:sticky md:top-0 md:h-screen md:shrink-0 flex-col overflow-hidden border-r border-border bg-background/95 backdrop-blur transition-[width] duration-200 ease-out",
                    collapsed ? "w-16" : "w-72",
                )}
            >
                <div className="flex items-center justify-start p-2.5">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Toggle sidebar"
                        className="h-10 w-10"
                        onClick={() => setCollapsed((value) => !value)}
                    >
                        <PanelLeft className="h-5 w-5" />
                    </Button>
                </div>

                <SidebarContent
                    user={user}
                    authLoading={authLoading}
                    loading={loading}
                    query={query}
                    setQuery={setQuery}
                    playlists={playlists}
                    filteredPlaylists={filteredPlaylists}
                    pathname={pathname}
                    collapsed={collapsed}
                    onSearchButtonClick={() => setCollapsed(false)}
                    onNavigateAction={onNavigateAction}
                    onLogin={loginAction}
                />
            </aside>

            <div className="md:hidden">
                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                    <SheetContent side="left" className="w-[88vw] max-w-sm p-0">
                        <div className="sr-only">
                            <SheetHeader>
                                <SheetTitle>Navigation</SheetTitle>
                                <SheetDescription>
                                    Browse and search your playlists.
                                </SheetDescription>
                            </SheetHeader>
                        </div>

                        <div className="flex h-full min-h-0 flex-col bg-background/95 backdrop-blur">
                            <SidebarContent
                                user={user}
                                authLoading={authLoading}
                                loading={loading}
                                query={query}
                                setQuery={setQuery}
                                playlists={playlists}
                                filteredPlaylists={filteredPlaylists}
                                pathname={pathname}
                                collapsed={false}
                                onNavigateAction={onNavigateAction}
                                onLogin={loginAction}
                            />
                        </div>
                    </SheetContent>
                </Sheet>
            </div>
        </>
    );
}
