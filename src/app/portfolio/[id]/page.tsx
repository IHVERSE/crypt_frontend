"use client";
import { useMemo, useState, use } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { ArrowUpRight, Wallet } from "lucide-react";
import { AddTradeModal } from "@/components/AddTradeModal";
import { WalletModal } from "@/components/WalletModal";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/api";
import { useCurrency } from "@/lib/currency";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FixedSummaryBar } from "@/components/FixedSummaryBar";
import { Input } from "@/components/ui/input";
import { ClosePositionModal } from "@/components/ClosePositionModal";



export default function PortfolioDetails({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();

    const [isTradeModalOpen, setIsTradeModalOpen] = useState(false);
    const [isWalletModalOpen, setIsWalletModalOpen] = useState(false);
    const [isClosePositionOpen, setIsClosePositionOpen] = useState(false);
    const [closePositionTarget, setClosePositionTarget] = useState<any>(null);
    const [historyRange, setHistoryRange] = useState<"24h" | "7d" | "1m" | "1y" | "custom">("7d");
    const [historyStart, setHistoryStart] = useState("");
    const [historyEnd, setHistoryEnd] = useState("");
    const [historyActionFilter, setHistoryActionFilter] = useState<"all" | "buy" | "sell">("all");
    const api = useApi();
    const { currency, setCurrency, supportedCurrencies, formatFromUsd } = useCurrency();

    const isAxiosNotFound = (error: any) => error?.response?.status === 404;

    // Fetch Summary
    const { data: summary, isLoading: isSummaryLoading, error: summaryError } = useQuery({
        queryKey: ['summary', id],
        queryFn: async () => {
            const res = await api.get(`/portfolio/${id}/summary`);
            return res.data;
        },
        refetchInterval: 10000
    });

    // Fetch Positions
    const { data: positions, isLoading: isPositionsLoading, error: positionsError } = useQuery({
        queryKey: ['positions', id],
        queryFn: async () => {
            const res = await api.get(`/portfolio/${id}/positions`);
            return res.data;
        },
        refetchInterval: 10000
    });

    // Fetch History (lot closures)
    const { data: historyRows, isLoading: isTradesLoading } = useQuery({
        queryKey: ['history', id],
        queryFn: async () => {
            const res = await api.get(`/portfolio/${id}/history`);
            return res.data;
        },
        refetchInterval: 10000
    });

    const filteredTrades = useMemo(() => {
        if (!historyRows || historyRows.length === 0) return [];

        const parseTradeTimestamp = (value: any) => {
            if (!value) return null;
            if (typeof value === "string") {
                const hasTimezone = /Z|[+-]\d{2}:\d{2}$/.test(value);
                return new Date(hasTimezone ? value : `${value}Z`);
            }
            return new Date(value);
        };

        const now = new Date();
        let start: Date | null = null;
        let end: Date | null = null;

        if (historyRange === "24h") {
            start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
            end = now;
        } else if (historyRange === "7d") {
            start = new Date(now);
            start.setDate(start.getDate() - 7);
            start.setHours(0, 0, 0, 0);
            end = now;
        } else if (historyRange === "1m") {
            start = new Date(now);
            start.setMonth(start.getMonth() - 1);
            start.setHours(0, 0, 0, 0);
            end = now;
        } else if (historyRange === "1y") {
            start = new Date(now);
            start.setFullYear(start.getFullYear() - 1);
            start.setHours(0, 0, 0, 0);
            end = now;
        } else if (historyRange === "custom") {
            if (historyStart) {
                start = new Date(`${historyStart}T00:00:00`);
            }
            if (historyEnd) {
                end = new Date(`${historyEnd}T23:59:59`);
            }
        }

        return historyRows.filter((row: any) => {
            const actionType = String(row.action_type || "BUY").toUpperCase();
            if (historyActionFilter !== "all" && actionType !== historyActionFilter.toUpperCase()) return false;

            const tradeDate = parseTradeTimestamp(row.close_time || row.open_time);
            if (!tradeDate || Number.isNaN(tradeDate.getTime())) return true;
            if (start && tradeDate < start) return false;
            if (end && tradeDate > end) return false;
            return true;
        });
    }, [historyRows, historyRange, historyStart, historyEnd, historyActionFilter]);

    if (isSummaryLoading || isPositionsLoading) {
        return (
            <DashboardShell title={`Portfolio #${id}`} description="Loading portfolio data">
                <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">Loading...</div>
            </DashboardShell>
        );
    }

    if (isAxiosNotFound(summaryError) || isAxiosNotFound(positionsError)) {
        return (
            <DashboardShell title={`Portfolio #${id}`} description="Portfolio unavailable">
                <Card>
                    <CardHeader>
                        <CardTitle>Portfolio not found</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-muted-foreground">
                            This portfolio was likely removed during DB flush. Create a new one from the portfolios page.
                        </p>
                        <Button onClick={() => router.push('/portfolios')}>Go to Portfolios</Button>
                    </CardContent>
                </Card>
            </DashboardShell>
        );
    }

    return (
        <DashboardShell
            title={`Portfolio #${id}`}
            description="Manage your assets and track performance"
            actions={
                <div className="flex items-center gap-2">
                    <Select value={currency} onValueChange={setCurrency}>
                        <SelectTrigger className="w-[110px]">
                            <SelectValue placeholder="Currency" />
                        </SelectTrigger>
                        <SelectContent>
                            {supportedCurrencies.map((code) => (
                                <SelectItem key={code} value={code}>{code}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Button variant="outline" className="hidden sm:inline-flex" onClick={() => setIsWalletModalOpen(true)}>
                        <Wallet className="mr-2 h-4 w-4" />
                        Manage Cash
                    </Button>
                    <Button onClick={() => setIsTradeModalOpen(true)}>
                        <ArrowUpRight className="mr-2 h-4 w-4" />
                        Add Trade
                    </Button>
                </div>
            }
        >
            <div className="space-y-6 pb-24">
                <div className="sm:hidden">
                    <Button variant="outline" onClick={() => setIsWalletModalOpen(true)}>
                        <Wallet className="mr-2 h-4 w-4" />
                        Manage Cash
                    </Button>
                </div>

             
                {/* Tabs */}
                <Tabs defaultValue="holdings" className="w-full">
                    <TabsList>
                        <TabsTrigger value="holdings">Holdings</TabsTrigger>
                        <TabsTrigger value="trades">Trade History</TabsTrigger>
                    </TabsList>

                    <TabsContent value="holdings">
                        <Card>
                            <CardHeader>
                                <CardTitle>Current Holdings</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {positions && positions.length > 0 ? (
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Asset</TableHead>
                                                    <TableHead>Invested</TableHead>
                                                    <TableHead>Avg Open</TableHead>
                                                    <TableHead>Fees</TableHead>
                                                    <TableHead>Net Value</TableHead>
                                                    <TableHead>P/L</TableHead>
                                                    <TableHead>P/L %</TableHead>
                                                    <TableHead className="text-right">Action</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {positions.map((p: any, i: number) => {
                                                    const pnlPct = p.invested_value > 0 ? (p.unrealized_pnl / p.invested_value) * 100 : 0;
                                                    const avgOpen = p.avg_price ?? 0;

                                                    return (
                                                        <TableRow
                                                            key={i}
                                                            className="cursor-pointer hover:bg-muted/50"
                                                            onClick={() => router.push(`/portfolio/${id}/position/${p.id}`)}
                                                        >
                                                            <TableCell className="font-bold">
                                                                {p.symbol}
                                                            </TableCell>
                                                            <TableCell>{formatFromUsd(p.invested_value)}</TableCell>
                                                            <TableCell>{formatFromUsd(avgOpen, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</TableCell>
                                                            <TableCell className="text-muted-foreground font-mono text-xs">{formatFromUsd(p.fees || 0)}</TableCell>
                                                            <TableCell className="font-medium">{formatFromUsd(p.current_value)}</TableCell>
                                                            <TableCell className={p.unrealized_pnl >= 0 ? "text-green-500" : "text-red-500"}>
                                                                {p.unrealized_pnl >= 0 ? "+" : ""}{formatFromUsd(Math.abs(p.unrealized_pnl))}
                                                            </TableCell>
                                                            <TableCell className={pnlPct >= 0 ? "text-green-500" : "text-red-500"}>
                                                                <span className="font-medium">{pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(2)}%</span>
                                                            </TableCell>
                                                            <TableCell className="text-right">
                                                                <Button
                                                                    variant="destructive"
                                                                    size="sm"
                                                                    onClick={(event) => {
                                                                        event.stopPropagation();
                                                                        setClosePositionTarget(p);
                                                                        setIsClosePositionOpen(true);
                                                                    }}
                                                                >
                                                                    Close
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </div>
                                ) : (
                                    <p className="text-muted-foreground text-center py-8">No holdings yet. Add a trade to get started!</p>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="trades">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
                            <div className="text-sm font-medium">History</div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-muted-foreground">Type</span>
                                    <Select
                                        value={historyActionFilter}
                                        onValueChange={(value) => setHistoryActionFilter(value as typeof historyActionFilter)}
                                    >
                                        <SelectTrigger className="h-8 w-[110px]">
                                            <SelectValue placeholder="Both" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Both</SelectItem>
                                            <SelectItem value="buy">Buy</SelectItem>
                                            <SelectItem value="sell">Sell</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                {[
                                    { label: "24H", value: "24h" },
                                    { label: "7D", value: "7d" },
                                    { label: "1M", value: "1m" },
                                    { label: "1Y", value: "1y" },
                                    { label: "Custom", value: "custom" },
                                ].map((option) => (
                                    <Button
                                        key={option.value}
                                        variant={historyRange === option.value ? "default" : "outline"}
                                        size="sm"
                                        onClick={() => setHistoryRange(option.value as typeof historyRange)}
                                    >
                                        {option.label}
                                    </Button>
                                ))}
                                {historyRange === "custom" ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Input
                                            type="date"
                                            value={historyStart}
                                            onChange={(e) => setHistoryStart(e.target.value)}
                                            className="h-8 w-[140px]"
                                        />
                                        <span className="text-xs text-muted-foreground">to</span>
                                        <Input
                                            type="date"
                                            value={historyEnd}
                                            onChange={(e) => setHistoryEnd(e.target.value)}
                                            className="h-8 w-[140px]"
                                        />
                                    </div>
                                ) : null}
                            </div>
                        </div>
                        <Card>
                            <CardHeader>
                                <CardTitle>Trade History</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {filteredTrades && filteredTrades.length > 0 ? (
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Action</TableHead>
                                                    <TableHead>Invested</TableHead>
                                                    <TableHead>Units</TableHead>
                                                    <TableHead>Fee</TableHead>
                                                    <TableHead>Open</TableHead>
                                                    <TableHead>Open Time</TableHead>
                                                    <TableHead>Close</TableHead>
                                                    <TableHead>Close Time</TableHead>
                                                    <TableHead>P/L ($)</TableHead>
                                                    <TableHead>P/L (%)</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {filteredTrades.map((t: any, i: number) => {
                                                    const invested = t.invested ?? 0;
                                                    const pnlValue = t.realized_pnl ?? null;
                                                    const pnlPct = t.pnl_percent ?? (invested > 0 && pnlValue !== null ? (pnlValue / invested) * 100 : null);
                                                    const openTime = t.open_time ? new Date(t.open_time) : null;
                                                    const closeTime = t.close_time ? new Date(t.close_time) : null;
                                                    const actionType = String(t.action_type || "BUY").toUpperCase();
                                                    const isBuy = actionType === "BUY";
                                                    const feeValue = t.fee_value ?? null;

                                                    return (
                                                        <TableRow
                                                            key={i}
                                                            className="cursor-pointer hover:bg-muted/50"
                                                            onClick={() => router.push(`/portfolio/${id}/position/${t.coin_id || t.symbol.toLowerCase()}`)}
                                                        >
                                                        <TableCell>
                                                            <div className="flex items-center gap-2">
                                                                <span className={`px-2 py-1 rounded text-xs font-bold ${isBuy ? "bg-green-900/50 text-green-400" : "bg-red-900/50 text-red-400"}`}>
                                                                    {actionType}
                                                                </span>
                                                                <span className="font-semibold text-foreground">{t.symbol}</span>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>{formatFromUsd(invested)}</TableCell>
                                                        <TableCell>{(t.units || 0).toLocaleString(undefined, { maximumFractionDigits: 6 })}</TableCell>
                                                        <TableCell>{feeValue !== null ? formatFromUsd(feeValue) : "—"}</TableCell>
                                                        <TableCell>{t.open_price ? formatFromUsd(t.open_price, { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : "—"}</TableCell>
                                                        <TableCell>{openTime ? `${openTime.toLocaleDateString()} ${openTime.toLocaleTimeString()}` : "—"}</TableCell>
                                                        <TableCell>{t.close_price ? formatFromUsd(t.close_price, { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : "—"}</TableCell>
                                                        <TableCell>{closeTime ? `${closeTime.toLocaleDateString()} ${closeTime.toLocaleTimeString()}` : "—"}</TableCell>
                                                        <TableCell className={pnlValue !== null && pnlValue >= 0 ? "text-green-500" : pnlValue !== null ? "text-red-500" : "text-muted-foreground"}>
                                                            {pnlValue !== null ? `${pnlValue >= 0 ? "+" : ""}${formatFromUsd(Math.abs(pnlValue))}` : "—"}
                                                        </TableCell>
                                                        <TableCell className={pnlPct !== null && pnlPct >= 0 ? "text-green-500" : pnlPct !== null ? "text-red-500" : "text-muted-foreground"}>
                                                            {pnlPct !== null ? `${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(2)}%` : "—"}
                                                        </TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </div>
                                ) : (
                                    <p className="text-muted-foreground text-center py-8">No trades in this range.</p>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            {summary ? (
                <FixedSummaryBar
                    items={[
                        {
                            label: "Cash Available",
                            value: formatFromUsd(summary.cash_balance, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        },
                        {
                            label: "Total Invested",
                            value: formatFromUsd(summary.metrics.total_invested),
                            operator: "+",
                        },
                        {
                            label: "Profit/Loss",
                            value: `${summary.metrics.total_unrealized_pnl >= 0 ? "+" : "-"}${formatFromUsd(Math.abs(summary.metrics.total_unrealized_pnl))}`,
                            tone: summary.metrics.total_unrealized_pnl >= 0 ? "positive" : "negative",
                            operator: "+",
                        },
                        {
                            label: "Portfolio Value",
                            value: formatFromUsd(summary.metrics.total_value),
                            operator: "=",
                        },
                    ]}
                />
            ) : null}

            {/* Modals */}
            <AddTradeModal
                isOpen={isTradeModalOpen}
                onClose={() => setIsTradeModalOpen(false)}
                portfolioId={id}
            />

            <WalletModal
                isOpen={isWalletModalOpen}
                onClose={() => setIsWalletModalOpen(false)}
                portfolioId={id}
            />

            <ClosePositionModal
                isOpen={isClosePositionOpen}
                onClose={() => {
                    setIsClosePositionOpen(false);
                    setClosePositionTarget(null);
                }}
                portfolioId={id}
                position={closePositionTarget}
            />

        </DashboardShell>
    );
}

