import Link from "next/link";

export default function NotFound() {
    return (
        <main className="flex flex-1 items-center justify-center p-4">
            <div className="w-full max-w-md border border-border bg-card p-6 text-center space-y-4">
                <div className="space-y-1.5">
                    <h1 className="text-lg font-semibold">Page not found</h1>
                    <p className="text-sm text-muted-foreground">
                        The playlist, video, or page you requested could not be
                        found.
                    </p>
                </div>
                <Link
                    href="/"
                    className="inline-flex h-9 items-center justify-center border border-border bg-background px-4 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors"
                >
                    Back to Home
                </Link>
            </div>
        </main>
    );
}
