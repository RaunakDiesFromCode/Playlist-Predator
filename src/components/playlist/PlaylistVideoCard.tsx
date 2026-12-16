import { memo, useCallback } from "react";
import Image from "next/image";
import { ExternalLink } from "lucide-react";

import { useIsMounted } from "@/hooks/use-mounted";
import { VideoMetadata } from "@/types/playlist";
import { VideoProgress, VideoStatus } from "@/types/progress";
import { VideoCrewMember } from "@/types/friends";
import { cn } from "@/lib/utils";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "../ui/button";

function getMemberAvatarUrl(member: VideoCrewMember) {
    if (member.avatarUrl) return member.avatarUrl;
    return `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(
        member.name || "User",
    )}&radius=0`;
}

interface Props {
    id?: string;
    video: VideoMetadata;
    progressEntry?: VideoProgress;
    onStatusChange: (id: string, status: VideoStatus) => void;
    onVideoClick?: (video: VideoMetadata) => void;
    serialNumber: number;
    completedCrew?: VideoCrewMember[];
    currentUserId?: string;
    isMobile?: boolean;
}

/* ---------------- UI STATUS LAYER ---------------- */

const UI_STATUS_OPTIONS = ["DONE", "STUDY", "REWATCH", "SKIP"] as const;
type UIStatus = (typeof UI_STATUS_OPTIONS)[number];

// Map UI → backend
const UI_TO_BACKEND: Record<UIStatus, VideoStatus> = {
    DONE: "DONE",
    SKIP: "SKIP",
    STUDY: "NONE",
    REWATCH: "REWATCH",
};

// Map backend → UI (for Select value)
function backendToUI(status: VideoStatus): UIStatus {
    if (status === "NONE") return "STUDY";
    if (status === "REWATCH") return "REWATCH";
    return status;
}

/* ---------------- STYLES ---------------- */

const STATUS_STYLES: Record<UIStatus, { trigger: string; item: string }> = {
    DONE: {
        trigger:
            "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
        item: "text-emerald-700 dark:text-emerald-400 focus:bg-emerald-500/15",
    },
    STUDY: {
        trigger:
            "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
        item: "text-blue-700 dark:text-blue-400 focus:bg-blue-500/15",
    },
    REWATCH: {
        trigger:
            "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
        item: "text-amber-700 dark:text-amber-400 focus:bg-amber-500/15",
    },
    SKIP: {
        trigger:
            "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
        item: "text-red-700 dark:text-red-400 focus:bg-red-500/15",
    },
};

function formatCompletionDate(value?: string) {
    if (!value) return null;

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;

    const today = new Date();
    const startOfToday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
    );
    const startOfThatDay = new Date(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate(),
    );

    const dayDiff = Math.round(
        (startOfToday.getTime() - startOfThatDay.getTime()) /
            (1000 * 60 * 60 * 24),
    );

    if (dayDiff === 0) return "Today";
    if (dayDiff === 1) return "Yesterday";

    return new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
    }).format(parsed);
}

/* ---------------- COMPONENT ---------------- */

const PlaylistVideoCardInner = ({
    id,
    video,
    progressEntry,
    onStatusChange,
    onVideoClick,
    serialNumber,
    completedCrew = [],
    currentUserId,
    isMobile = false,
}: Props) => {
    const isMounted = useIsMounted();
    const currentStatus = progressEntry?.status ?? "NONE";
    const uiValue = backendToUI(currentStatus);
    const completionLabel = formatCompletionDate(progressEntry?.updatedAt);

    const maxVisible = isMobile ? 3 : 4;
    const hasOverflow = completedCrew.length > (isMobile ? 4 : 5);
    const visibleMembers = hasOverflow
        ? completedCrew.slice(0, maxVisible)
        : completedCrew;
    const hiddenCount = hasOverflow ? completedCrew.length - maxVisible : 0;

    const handleValueChange = useCallback(
        (value: string) => {
            const backendStatus = UI_TO_BACKEND[value as UIStatus];
            onStatusChange(video.videoId, backendStatus);
        },
        [onStatusChange, video.videoId],
    );

    const handleClick = useCallback(() => {
        onVideoClick?.(video);
    }, [onVideoClick, video]);

    const isDimmed =
        currentStatus === "DONE" ||
        currentStatus === "SKIP" ||
        currentStatus === "REWATCH";

    return (
        <Card
            id={id}
            className={cn(
                "group flex flex-col gap-3 p-3 shadow-none transition-colors md:flex-row md:items-center",
                isDimmed ? "bg-muted/25" : "bg-card",
            )}
        >
            <div className="flex w-full items-start gap-3 min-w-0 md:flex-1 md:items-center">
                {/* Left pane: Thumbnail + Crew's pfp */}
                <div className="flex flex-col shrink-0 w-[96px] md:w-[120px]">
                    <button
                        type="button"
                        onClick={handleClick}
                        aria-label={`Play ${video.title}`}
                        className="relative w-full aspect-video overflow-hidden shape-rect-sm bg-black/10 text-left cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                        <Image
                            src={video.thumbnail}
                            alt={video.title}
                            fill
                            sizes="(max-width: 768px) 96px, 120px"
                            unoptimized
                            className={cn(
                                "object-cover transition-opacity",
                                isDimmed && "opacity-70 group-hover:opacity-100",
                            )}
                        />
                        <span className="absolute bottom-1 left-1 shape-rect-xs bg-black/70 px-1.5 py-0.5 text-[11px] font-bold text-white">
                            {serialNumber}
                        </span>
                    </button>

                    {/* Crew completed avatars below thumbnail */}
                    {completedCrew.length > 0 && (
                        <div className="mt-1 w-full flex items-center">
                            <TooltipProvider delayDuration={150}>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <button
                                            type="button"
                                            className="flex items-center gap-[2px] max-w-full overflow-hidden text-left cursor-pointer focus:outline-none"
                                            aria-label={`View who completed ${video.title}`}
                                        >
                                            {visibleMembers.map((member) => {
                                                const isSelf =
                                                    member.userId === currentUserId;
                                                return (
                                                    <Tooltip key={member.userId}>
                                                        <TooltipTrigger asChild>
                                                            <Avatar
                                                                className={cn(
                                                                    "h-[18px] w-[18px] shrink-0 shape-circle border select-none transition-colors",
                                                                    isSelf
                                                                        ? "border-emerald-500/70 ring-1 ring-emerald-500/30"
                                                                        : "border-border",
                                                                )}
                                                            >
                                                                <AvatarImage
                                                                    src={getMemberAvatarUrl(
                                                                        member,
                                                                    )}
                                                                    alt={
                                                                        member.name
                                                                    }
                                                                    className="object-cover"
                                                                />
                                                                <AvatarFallback
                                                                    className={cn(
                                                                        "shape-circle font-bold text-[9px]",
                                                                        isSelf
                                                                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                                                            : "bg-muted text-foreground/80",
                                                                    )}
                                                                >
                                                                    {member.name
                                                                        .charAt(
                                                                            0,
                                                                        )
                                                                        .toUpperCase()}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                        </TooltipTrigger>
                                                        <TooltipContent
                                                            side="bottom"
                                                            className="shape-rect-sm text-[11px] py-1 px-2 font-sans"
                                                        >
                                                            <span>
                                                                {member.name}
                                                                {isSelf && " (You)"}
                                                                {member.role === "owner" && " · Host"}
                                                            </span>
                                                        </TooltipContent>
                                                    </Tooltip>
                                                );
                                            })}

                                            {hiddenCount > 0 && (
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <div
                                                            className="flex h-[18px] px-1.5 shrink-0 items-center justify-center shape-capsule border border-primary/40 bg-primary/10 font-bold text-[9px] text-primary select-none hover:bg-primary/20 transition-colors"
                                                        >
                                                            +{hiddenCount}
                                                        </div>
                                                    </TooltipTrigger>
                                                    <TooltipContent
                                                        side="bottom"
                                                        className="rounded-xl text-[11px] py-1 px-2 font-sans"
                                                    >
                                                        <span>
                                                            +{hiddenCount} more crew {hiddenCount === 1 ? "member" : "members"}
                                                        </span>
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}
                                        </button>
                                    </DropdownMenuTrigger>

                                <DropdownMenuContent
                                    align="start"
                                    className="w-56 shape-rect-md p-2 space-y-1.5"
                                >
                                    <div className="flex items-center justify-between px-1 text-xs font-semibold text-foreground">
                                        <span>Completed by Crew</span>
                                        <Badge
                                            variant="secondary"
                                            className="shape-capsule px-1.5 py-0 text-[10px]"
                                        >
                                            {completedCrew.length}
                                        </Badge>
                                    </div>
                                    <div className="max-h-48 overflow-y-auto space-y-1 pt-1">
                                        {completedCrew.map((member) => {
                                            const isSelf =
                                                member.userId === currentUserId;
                                            const formattedDate =
                                                formatCompletionDate(
                                                    member.completedAt ??
                                                        undefined,
                                                );

                                            return (
                                                <div
                                                    key={member.userId}
                                                    className="flex items-center justify-between gap-2 px-1.5 py-1 text-xs bg-muted/40 shape-rect-sm border border-border/50"
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <Avatar
                                                            className={cn(
                                                                "h-5 w-5 shrink-0 shape-circle border",
                                                                isSelf
                                                                    ? "border-emerald-500/70"
                                                                    : "border-border",
                                                            )}
                                                        >
                                                            <AvatarImage
                                                                src={getMemberAvatarUrl(
                                                                    member,
                                                                )}
                                                                alt={member.name}
                                                                className="object-cover"
                                                            />
                                                            <AvatarFallback
                                                                className={cn(
                                                                    "shape-circle font-bold text-[10px]",
                                                                    isSelf
                                                                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                                                        : "bg-muted",
                                                                )}
                                                            >
                                                                {member.name
                                                                    .charAt(0)
                                                                    .toUpperCase()}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <span className="truncate font-medium">
                                                            {member.name}{" "}
                                                            {isSelf && "(You)"}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-1 shrink-0 text-[10px]">
                                                        {member.role ===
                                                            "owner" && (
                                                            <span className="text-primary font-medium">
                                                                Host
                                                            </span>
                                                        )}
                                                        {formattedDate && (
                                                            <span className="text-muted-foreground">
                                                                {formattedDate}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </TooltipProvider>
                    </div>
                )}
                </div>

                {/* Text (Clickable to play video) */}
                <button
                    type="button"
                    onClick={handleClick}
                    className="min-w-0 flex-1 space-y-1 text-left cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                    <p className="font-medium leading-snug line-clamp-2">
                        {video.title}
                    </p>
                    <p className="text-sm text-foreground/70 line-clamp-1">
                        {video.channelTitle} · {video.durationFormatted}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {currentStatus === "DONE"
                            ? "Completed"
                            : currentStatus === "REWATCH"
                              ? "Rewatch"
                              : currentStatus === "SKIP"
                                ? "Skipped"
                                : "Study"}
                        {isMounted && completionLabel
                            ? ` ${completionLabel}`
                            : ""}
                    </p>
                </button>
            </div>

            <div className="flex flex-col items-center gap-2 w-full md:w-auto shrink-0">
                <Button className="w-full md:flex hidden" variant="outline" asChild>
                    <a
                        href={
                            video.watchUrl ??
                            `https://www.youtube.com/watch?v=${video.videoId}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-1.5 w-full"
                    >
                        Open
                        <ExternalLink className=" h-4 w-4" />
                    </a>
                </Button>

                {/* Select */}
                <Select value={uiValue} onValueChange={handleValueChange}>
                    <SelectTrigger
                        className={`h-9 md:h-8 w-full border text-xs font-bold md:w-30 ${STATUS_STYLES[uiValue].trigger}`}
                    >
                        <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                        <SelectGroup>
                            {UI_STATUS_OPTIONS.map((status) => (
                                <SelectItem
                                    key={status}
                                    value={status}
                                    className={`cursor-pointer font-semibold ${STATUS_STYLES[status].item}`}
                                >
                                    {status}
                                </SelectItem>
                            ))}
                        </SelectGroup>
                    </SelectContent>
                </Select>
            </div>
        </Card>
    );
};

export default memo(PlaylistVideoCardInner);
