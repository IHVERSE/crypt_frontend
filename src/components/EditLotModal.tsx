"use client";

import { useEffect, useState } from "react";
import { useApi } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { useCurrency } from "@/lib/currency";

interface EditableLot {
    id: number;
    trade_id: number;
    symbol: string;
    purchase_price: number;
    original_qty: number;
    trade_quantity?: number;
    remaining_qty: number;
    fee: number;
    fee_type?: "FIXED" | "PERCENTAGE";
}

interface EditLotModalProps {
    isOpen: boolean;
    onClose: () => void;
    portfolioId: string;
    coinId: string;
    lot: EditableLot | null;
}

export function EditLotModal({ isOpen, onClose, portfolioId, coinId, lot }: EditLotModalProps) {
    const [price, setPrice] = useState("");
    const [quantity, setQuantity] = useState("");
    const [fee, setFee] = useState("");
    const [feeType, setFeeType] = useState<"FIXED" | "PERCENTAGE">("FIXED");
    const [loading, setLoading] = useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

    const queryClient = useQueryClient();
    const api = useApi();
    const { currency, convertFromUsd, convertToUsd, formatFromUsd } = useCurrency();

    const lotUnits = lot?.original_qty ?? 0;
    const lotFeeType = (lot?.fee_type || "FIXED").toUpperCase() as "FIXED" | "PERCENTAGE";
    const refundEstimateUsd = lot
        ? lot.purchase_price * (lot.trade_quantity ?? lotUnits) + (lotFeeType === "FIXED" ? (lot.fee || 0) : 0)
        : 0;

    useEffect(() => {
        if (!lot || !isOpen) return;
        setPrice(String(convertFromUsd(lot.purchase_price ?? 0)));
        setQuantity(String(lot.original_qty ?? ""));
        setFee(String(convertFromUsd(lot.fee ?? 0)));
        setFeeType((lot.fee_type || "FIXED").toUpperCase() as "FIXED" | "PERCENTAGE");
    }, [lot, isOpen, convertFromUsd]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!lot) return;

        setLoading(true);
        try {
            await api.patch(`/trades/${lot.trade_id}`, null, {
                params: {
                    portfolio_id: portfolioId,
                    price: convertToUsd(parseFloat(price)),
                    quantity: parseFloat(quantity),
                    fee: feeType === "FIXED" ? convertToUsd(parseFloat(fee || "0")) : parseFloat(fee || "0"),
                    fee_type: feeType,
                }
            });

            queryClient.invalidateQueries({ queryKey: ["positions", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["summary", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["trades", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["lots", portfolioId, coinId] });
            queryClient.invalidateQueries({ queryKey: ["position-detail", portfolioId, coinId] });

            toast.success("Trade lot updated", {
                description: `Updated ${lot.symbol} lot #${lot.id}`
            });
            onClose();
        } catch (error: any) {
            const detail = error?.response?.data?.detail;
            toast.error("Unable to update lot", {
                description: detail || "Please verify the new values and try again."
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!lot) return;
        setLoading(true);
        try {
            await api.delete(`/trades/${lot.trade_id}`, {
                params: { portfolio_id: portfolioId }
            });

            queryClient.invalidateQueries({ queryKey: ["positions", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["summary", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["trades", portfolioId] });
            queryClient.invalidateQueries({ queryKey: ["lots", portfolioId, coinId] });
            queryClient.invalidateQueries({ queryKey: ["position-detail", portfolioId, coinId] });

            toast.success("Trade lot deleted", {
                description: `Removed ${lot.symbol} lot #${lot.id}`
            });
            setIsDeleteConfirmOpen(false);
            onClose();
        } catch (error: any) {
            const detail = error?.response?.data?.detail;
            toast.error("Unable to delete lot", {
                description: detail || "Please try again."
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Dialog open={isOpen} onOpenChange={onClose}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Edit Trade Lot (#{lot?.id})</DialogTitle>
                    </DialogHeader>

                <form onSubmit={handleSubmit} className="grid gap-4 py-4">
                    <div className="p-3 bg-muted rounded-lg text-sm space-y-1">
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Token</span>
                            <span className="font-medium">{lot?.symbol || "-"}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-muted-foreground">Units Left</span>
                            <span className="font-medium">{lot?.remaining_qty ?? 0}</span>
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="edit-price">Buy Price ({currency})</Label>
                        <Input
                            id="edit-price"
                            type="number"
                            step="any"
                            min="0"
                            value={price}
                            onChange={(e) => setPrice(e.target.value)}
                            required
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="edit-quantity">Original Quantity</Label>
                        <Input
                            id="edit-quantity"
                            type="number"
                            step="any"
                            min="0"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            required
                        />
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
                            id="edit-fee"
                            type="number"
                            placeholder={feeType === "FIXED" ? "0.00" : "0.1"}
                            step="any"
                            value={fee}
                            onChange={(e) => setFee(e.target.value)}
                        />
                    </div>

                    <DialogFooter>
                        <div className="flex w-full flex-col gap-2">
                            <Button type="submit" disabled={loading} className="w-full">
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Changes
                            </Button>
                            <Button type="button" variant="destructive" disabled={loading} className="w-full" onClick={() => setIsDeleteConfirmOpen(true)}>
                                Delete Lot
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
                </DialogContent>
            </Dialog>

            <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
                <DialogContent className="sm:max-w-[400px]">
                    <DialogHeader>
                        <DialogTitle>Delete Lot</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Deleting a lot is permanent and cannot be undone.</p>
                        <div className="rounded-md border bg-muted/50 p-3">
                            <div className="flex items-center justify-between">
                                <span>Lot size</span>
                                <span className="font-medium text-foreground">{lotUnits} {lot?.symbol}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span>Estimated refund</span>
                                <span className="font-medium text-foreground">{formatFromUsd(refundEstimateUsd)}</span>
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="mt-4">
                        <Button type="button" variant="outline" onClick={() => setIsDeleteConfirmOpen(false)} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="button" variant="destructive" onClick={handleDelete} disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
