"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatDate, isOtaChannel } from "@/utils/reservationUtils";
import { ReservationItem } from "./RoomStatusMatrix";
import {
  Tile,
  TileHeader,
  Segmented,
  EmptyState,
  CardList,
  ListCard,
  ListCardHeader,
  ListCardActions,
} from "@/components/ui/bento";
import { TimeIcon, CheckCircleIcon } from "@/icons";

interface DailyOperationsHubProps {
  reservations: ReservationItem[];
}

export default function DailyOperationsHub({
  reservations,
}: DailyOperationsHubProps) {
  const [activeTab, setActiveTab] = useState<"checkin" | "checkout" | "tomorrow">("checkin");

  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);

  const checkInToday = reservations.filter(
    (r) =>
      r.tgl_checkin?.slice(0, 10) === todayStr &&
      r.status_reservasi !== "Batal"
  );

  const checkOutToday = reservations.filter(
    (r) =>
      r.tgl_checkout?.slice(0, 10) === todayStr &&
      r.status_reservasi !== "Batal"
  );

  const checkInTomorrow = reservations.filter(
    (r) =>
      r.tgl_checkin?.slice(0, 10) === tomorrowStr &&
      r.status_reservasi !== "Batal"
  );

  const currentList =
    activeTab === "checkin"
      ? checkInToday
      : activeTab === "checkout"
        ? checkOutToday
        : checkInTomorrow;

  const formatRupiah = (val: string | number) => {
    const num = Number(String(val).replace(/[^0-9]/g, "")) || 0;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(num);
  };

  const getOtaBadge = (channel: string) => {
    const ch = (channel || "").toLowerCase();
    if (ch.includes("traveloka")) return { label: "Traveloka", color: "bg-sky-50 text-sky-700 border-sky-200" };
    if (ch.includes("booking")) return { label: "Booking.com", color: "bg-blue-50 text-blue-700 border-blue-200" };
    if (ch.includes("agoda")) return { label: "Agoda", color: "bg-rose-50 text-rose-700 border-rose-200" };
    if (ch.includes("airbnb")) return { label: "Airbnb", color: "bg-pink-50 text-pink-700 border-pink-200" };
    if (ch.includes("tiket")) return { label: "Tiket.com", color: "bg-amber-50 text-amber-800 border-amber-200" };
    return { label: "Langsung (WA)", color: "bg-papua-green/10 text-papua-green-dark border-papua-green/25" };
  };

  const getWaLink = (item: ReservationItem, type: "checkin" | "checkout" | "tomorrow") => {
    const phone = item.no_hp ? item.no_hp.replace(/[^0-9]/g, "").replace(/^0/, "62") : "";
    if (!phone) return "#";

    let message = "";
    if (type === "checkin") {
      message = `Halo ${item.nama_tamu}, kami dari Homestay ARUM ingin mengonfirmasi kedatangan Anda hari ini di kamar ${item.id_kamar}. Jam berapa perkiraan tiba di homestay?`;
    } else if (type === "checkout") {
      message = `Halo ${item.nama_tamu}, kami dari Homestay ARUM mengucapkan terima kasih telah menginap. Kami ingin mengonfirmasi jadwal check-out Anda hari ini.`;
    } else {
      message = `Halo ${item.nama_tamu}, kami dari Homestay ARUM mengingatkan jadwal check-in Anda besok (${formatDate(item.tgl_checkin)}) di kamar ${item.id_kamar}. Kami siap menyambut Anda!`;
    }

    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  return (
    <Tile size="md" className="flex flex-col">
      <TileHeader
        icon={TimeIcon}
        title="Pusat Operasional Front Desk"
        subtitle="Jadwal kedatangan, kepulangan, dan koordinasi tamu."
      />

      <div className="mb-3">
        <Segmented
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "checkin", label: `Check-in (${checkInToday.length})` },
            { value: "checkout", label: `Check-out (${checkOutToday.length})` },
            { value: "tomorrow", label: `Besok (${checkInTomorrow.length})` },
          ]}
        />
      </div>

      {currentList.length === 0 ? (
        <EmptyState
          icon={CheckCircleIcon}
          title={
            activeTab === "checkin"
              ? "Tidak ada jadwal check-in hari ini"
              : activeTab === "checkout"
                ? "Tidak ada jadwal check-out hari ini"
                : "Tidak ada jadwal check-in besok"
          }
        >
          Semua operasional jadwal tamu dalam kondisi terkendali.
        </EmptyState>
      ) : (
        <CardList columns={1}>
          {currentList.map((item) => {
            const ota = getOtaBadge(item.sumber_booking);
            return (
              <ListCard key={item.id} tone="soft">
                <ListCardHeader
                  avatar={item.nama_tamu?.charAt(0).toUpperCase() || "T"}
                  title={item.nama_tamu}
                  subtitle={
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-papua-primary">{item.id_kamar}</span>
                      {item.jam_kedatangan && <span>• ETA {item.jam_kedatangan}</span>}
                      <span>• {item.jumlah_tamu ? `${item.jumlah_tamu} Tamu` : "1 Tamu"}</span>
                    </div>
                  }
                  badge={
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${ota.color}`}>
                      {ota.label}
                    </span>
                  }
                />

                <ListCardActions>
                  <div className="text-[11px] md:text-xs">
                    <span className="font-bold text-papua-primary tabular-nums">{formatRupiah(item.total_tagihan)}</span>
                    <span
                      className={`ml-1.5 text-[10px] md:text-[11px] font-bold ${
                        item.status_bayar === "Lunas"
                          ? "text-papua-green-dark"
                          : isOtaChannel(item.sumber_booking)
                            ? "text-blue-700"
                            : "text-papua-accent-dark"
                      }`}
                    >
                      {item.status_bayar === "Lunas"
                        ? "Lunas"
                        : isOtaChannel(item.sumber_booking)
                          ? "Cair Check-out"
                          : item.status_bayar}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {item.no_hp && (
                      <a
                        href={getWaLink(item, activeTab)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 md:px-3 md:py-1.5 rounded-full bg-papua-green hover:bg-papua-green-dark text-white text-[11px] md:text-xs font-bold transition-colors"
                      >
                        WA
                      </a>
                    )}
                    <Link
                      href={item.id ? `/reservasi/${item.id}` : "/reservasi"}
                      className="px-2.5 py-1 md:px-3 md:py-1.5 rounded-full bg-white border border-papua-primary/15 hover:bg-papua-primary/5 text-papua-primary text-[11px] md:text-xs font-bold transition-colors"
                    >
                      Detail
                    </Link>
                  </div>
                </ListCardActions>
              </ListCard>
            );
          })}
        </CardList>
      )}
    </Tile>
  );
}
