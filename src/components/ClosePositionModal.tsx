"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrency } from "@/lib/currency";

interface ClosePositionModalProps {
    isOpen: boolean;
    onClose: () => void;
    portfolioId: string;
    position: {
        id: string;
        symbol: string;
        units: number;
        current_price?: number;
        avg_price?: number;
    } | null;
}

export function ClosePositionModal({ isOpen, onClose, portfolioId, position }: ClosePositionModalProps) {
    const [price, setPrice] = useState("");
    const [isPriceManual, setIsPriceManual] = useState(false);
    const [fee, setFee] = useState("");
    const [feeType, setFeeType] = useState<"FIXED" | "PERCENTAGE">("FIXED");
    const [loading, setLoading] = useState(false);

    const api = useApi();
    const queryClient = useQueryClient();
    const { currency, convertToUsd, formatLocal, formatFromUsd } = useCurrency();

    const { data: livePosition } = useQuery({
        queryKey: ["position-detail", portfolioId, position?.id, "live-close"],
        queryFn: async () => {
            const res = await api.get(`/portfolio/${portfolioId}/positions/${position?.id}`);
            return res.data;
        },
        enabled: isOpen && !!position?.id,
        refetchInterval: 10000,
        refetchIntervalInBackground: true,
    });

    const livePrice = livePosition?.current_price ?? position?.current_price ?? position?.avg_price ?? 0;
    const units = livePosition?.units ?? position?.units ?? 0;
    const tradeValue = parseFloat(price || "0") * units;
    const feeAmount = feeType === "PERCENTAGE"
        ? tradeValue * (parseFloat(fee || "0") / 100)
        : parseFloat(fee || "0");
    const feeUnits = feeType === "PERCENTAGE"
        ? units * (parseFloat(fee || "0") / 100)
        : 0;

    useEffect(() => {
        if (!isOpen) return;
        setPrice(livePrice ? livePrice.toString() : "");
        setIsPriceManual(false);
        setFee("");
        setFeeType("FIXED");
    }, [isOpen, livePrice]);

    useEffect(() => {
        if (!isOpen || isPriceManual) return;
        setPrice(livePrice ? livePrice.toString() : "");
    }, [livePrice, isOpen, isPriceManual]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!position) return;

        const priceNum = parseFloat(price);
        const feeNum = parseFloat(fee || "0");

        if (!Number.isFinite(priceNum) || priceNum <= 0) {
            toast.error("Invalid price", { description: "Enter a valid sell price." });
            return;
        }

        if (!Number.isFinite(feeNum) || feeNum < 0) {
            toast.error("Invalid fee", { description: "Fee cannot be negative." });
            return;
        }

        if (units <= 0) {
            toast.error("Invalid position", { description: "No units available to close." });
            return;
        }

        setLoading(true);
        try {
            await api.post("/trades", null, {
                params: {
                    portfolio_id: portfolioId,
                    coin_id: position.id,
                    symbol: position.symbol.toUpperCase(),
                    type: "SELL",
                    price: convertToUsd(priceNum),
                    quantity: units,
                    fee: feeType === "FIXED" ? convertToUsd(feeNum) : feeNum,
                    fee_type: feeType,
                }
            });

            queryClient.invalidateQueries({ queryKey: ["positions", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["summary", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["history", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["trades", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["position-detail", portfolioId, position.id] });
            queryClient.invalidateQueries({ queryKey: ["lots", portfolioId, position.id] });

            toast.success("Position Closed", {
                description: `Sold ${units.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${position.symbol} @ ${formatLocal(priceNum, { minimumFractionDigits: 3, maximumFractionDigits: 6 })}`
            });

            onClose();
        } catch (error: any) {
            console.error("Close position failed", error);
            const detail = error?.response?.data?.detail;
            toast.error("Close Failed", {
                description: detail || "Please check your inputs and try again."
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="sm:max-w-[430px]">
                <DialogHeader>
                    <DialogTitle>Close Position ({position?.symbol || "Asset"})</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="grid gap-4 py-2">
                    <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm space-y-1">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Units to Sell</span>
                            <span className="font-medium">{units.toLocaleString(undefined, { maximumFractionDigits: 6 })} {position?.symbol}</span>
                        </div>
                        {position?.avg_price ? (
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Avg Open</span>
                                <span className="font-medium">{formatFromUsd(position.avg_price, { minimumFractionDigits: 3, maximumFractionDigits: 6 })}</span>
                            </div>
                        ) : null}
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="close-price">Sell Price ({currency})</Label>
                        <Input
                            id="close-price"
                            type="number"
                            placeholder="Current market price..."
                            step="any"
                            value={price}
                            onChange={(e) => {
                                setPrice(e.target.value);
                                setIsPriceManual(true);
                            }}
                            required
                        />
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span>Live price updates every 10 seconds.</span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2"
                                onClick={() => {
                                    setPrice(livePrice ? livePrice.toString() : "");
                                    setIsPriceManual(false);
                                }}
                            >
                                Use live price
                            </Button>
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label>Trading Fee</Label>
                        <Tabs value={feeType} onValueChange={(v: any) => setFeeType(v as "FIXED" | "PERCENTAGE")} className="w-full">
                            <TabsList className="grid w-full grid-cols-2 h-9">
                                <TabsTrigger value="FIXED" className="text-xs">{currency} Fixed</TabsTrigger>
                                <TabsTrigger value="PERCENTAGE" className="text-xs">% Percentage</TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <Input
                            id="close-fee"
                            type="number"
                            placeholder={feeType === "FIXED" ? "0.00" : "0.1"}
                            step="any"
                            value={fee}
                            onChange={(e) => setFee(e.target.value)}
                        />
                        {feeType === "PERCENTAGE" && fee && tradeValue > 0 && (
                            <p className="text-xs text-muted-foreground">
                                = {feeUnits.toLocaleString(undefined, { maximumFractionDigits: 6 })} {position?.symbol} fee (~{formatLocal(feeAmount)})
                            </p>
                        )}
                    </div>

                    <div className="flex justify-between items-center p-3 bg-muted rounded-lg text-sm">
                        <span className="text-muted-foreground">Net Proceeds</span>
                        <span className="font-semibold text-green-500">
                            {formatLocal(tradeValue - feeAmount)}
                        </span>
                    </div>

                    <DialogFooter>
                        <Button type="submit" disabled={loading} className="w-full" variant="destructive">
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Confirm Close
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
