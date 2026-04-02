import { Fragment } from "react";

import { cn } from "@/lib/utils";

export interface FixedSummaryItem {
    label: string;
    value: string;
    tone?: "positive" | "negative" | "neutral";
    operator?: "+" | "=";
}

interface FixedSummaryBarProps {
    items: FixedSummaryItem[];
    className?: string;
}

const toneClasses: Record<NonNullable<FixedSummaryItem["tone"]>, string> = {
    positive: "text-emerald-500",
    negative: "text-red-500",
    neutral: "text-foreground",
};

export function FixedSummaryBar({ items, className }: FixedSummaryBarProps) {
    if (items.length === 0) return null;

    const gridTemplateColumns = items
        .map((_, index) => (index === 0 ? "minmax(0, 1fr)" : "2.75rem minmax(0, 1fr)"))
        .join(" ");

    return (
        <div className={cn("fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 backdrop-blur md:left-64", className)}>
            <div className="mx-auto flex w-full max-w-6xl items-center px-4 py-7 text-xs sm:px-6 lg:px-8">
                <div className="grid w-full items-center gap-x-0" style={{ gridTemplateColumns }}>
                    {items.map((item, index) => (
                        <Fragment key={`${item.label}-${index}`}>
                            {index > 0 && item.operator ? (
                                <div className="relative flex h-full items-center justify-center">
                                    {/* <span
                                        aria-hidden="true"
                                        className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border/70"
                                    /> */}
                                    <span className="relative z-10 rounded-full bg-background px-1 text-2xl font-semibold text-muted-foreground">
                                        {item.operator}
                                    </span>
                                </div>
                            ) : null}
                            <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center">
                                <div className="min-w-0">
                                    <div className="truncate text-xs uppercase tracking-wide text-muted-foreground">
                                        {item.label}
                                    </div>
                                    <div
                                        className={cn(
                                            "truncate text-base font-semibold sm:text-lg",
                                            toneClasses[item.tone || "neutral"]
                                        )}
                                    >
                                        {item.value}
                                    </div>
                                </div>
                            </div>
                        </Fragment>
                    ))}
                </div>
            </div>
        </div>
    );
}
