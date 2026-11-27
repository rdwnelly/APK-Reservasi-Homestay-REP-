"use client";

import React from "react";
import Link from "next/link";
import { formatDate, getStatusBayarBadge } from "@/utils/reservationUtils";
import {
  Tile,
  TileHeader,
  ActionChip,
  CardList,
  ListCard,
  ListCardHeader,
  ListCardActions,
} from "@/components/ui/bento";
import { BoxIconLine, CalenderIcon, PlusIcon } from "@/icons";

export interface ReservationItem {
  id?: string;
  nama_tamu: string;
  jumlah_tamu?: string | number;
  no_hp: string;
  sumber_booking: string;
  id_kamar: string;
  tgl_checkin: string;
  tgl_checkout: string;
  jam_kedatangan?: string;
  kamar_siap?: boolean;
  status_bayar: string;
  total_tagihan: string;
  status_kebersihan?: "siap" | "dipakai" | "perlu_bersih";
  status_reservasi?: "Aktif" | "DP" | "Selesai" | "Batal";
}

interface RoomInfo {
  id: string;
  name: string;
  type: string;
  capacity: string;
}

const ROOM_LIST: RoomInfo[] = [
  {
    id: "Double Room with AC",
    name: "Double Room with AC",
    type: "Kamar Utama AC",
    capacity: "2 Tamu",
  },
  {
    id: "Double Room with Fan",
    name: "Double Room with Fan",
    type: "Kamar Standar Kipas",
    capacity: "2 Tamu",
  },
  {
    id: "Single Room with Fan",
    name: "Single Room with Fan",
    type: "Kamar Single Kipas",
    capacity: "1 Tamu",
  },
];

interface RoomStatusMatrixProps {
  reservations: ReservationItem[];
}

export default function RoomStatusMatrix({ reservations }: RoomStatusMatrixProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const getRoomOccupancy = (roomName: string) => {
    const activeGuest = reservations.find((r) => {
      if (r.id_kamar !== roomName) return false;
      if (r.status_reservasi === "Batal" || r.status_reservasi === "Selesai") return false;

      const checkIn = new Date(r.tgl_checkin);
      checkIn.setHours(0, 0, 0, 0);
      const checkOut = new Date(r.tgl_checkout);
      checkOut.setHours(0, 0, 0, 0);

      return today >= checkIn && today < checkOut;
    });

    const nextGuest = !activeGuest
      ? reservations
          .filter((r) => {
            if (r.id_kamar !== roomName) return false;
            if (r.status_reservasi === "Batal" || r.status_reservasi === "Selesai") return false;
            const checkIn = new Date(r.tgl_checkin);
            checkIn.setHours(0, 0, 0, 0);
            return checkIn >= today;
          })
          .sort(
            (a, b) =>
              new Date(a.tgl_checkin).getTime() - new Date(b.tgl_checkin).getTime()
          )[0]
      : null;

    return { activeGuest, nextGuest };
  };

  return (
    <Tile size="md" className="flex flex-col">
      <TileHeader
        icon={BoxIconLine}
        title="Status Kamar Real-Time"
        subtitle="Pantau ketersediaan 3 kamar Homestay ARUM saat ini."
        action={
          <ActionChip href="/kalender" icon={CalenderIcon} variant="ghost" className="!py-1.5 !px-3 !text-xs">
            Kalender
          </ActionChip>
        }
      />

      <CardList columns={1} className="mt-1">
        {ROOM_LIST.map((room) => {
          const { activeGuest, nextGuest } = getRoomOccupancy(room.name);
          const isOccupied = !!activeGuest;
          const badgeBayar = activeGuest
            ? getStatusBayarBadge(
                activeGuest.status_bayar,
                activeGuest.sumber_booking,
                activeGuest.tgl_checkout
              )
            : null;

          return (
            <ListCard
              key={room.id}
              tone={isOccupied ? "redSoft" : "greenSoft"}
              className="flex flex-col justify-between"
            >
              <ListCardHeader
                title={room.name}
                subtitle={`${room.type} • ${room.capacity}`}
                badge={
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                      isOccupied
                        ? "bg-papua-red/10 text-papua-red-dark border-papua-red/25"
                        : "bg-papua-green/10 text-papua-green-dark border-papua-green/25"
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isOccupied ? "bg-papua-red animate-pulse" : "bg-papua-green"
                      }`}
                    />
                    {isOccupied ? "Terisi" : "Siap Huni"}
                  </span>
                }
              />

              <div className="mt-2 pt-2 md:mt-3 md:pt-2.5 border-t border-papua-primary/10 text-[11px] md:text-xs">
                {isOccupied && activeGuest ? (
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div>
                      <p className="font-bold text-papua-primary">{activeGuest.nama_tamu}</p>
                      <p className="text-papua-primary/65 text-[10.5px] md:text-[11px] mt-0.5">
                        Check-out: <span className="font-semibold text-papua-red-dark">{formatDate(activeGuest.tgl_checkout)}</span>
                        {activeGuest.sumber_booking ? ` • ${activeGuest.sumber_booking}` : ""}
                      </p>
                    </div>
                    {badgeBayar && (
                      <span
                        className={`font-bold px-2 py-0.5 rounded-full text-[10px] border ${badgeBayar.badgeClass}`}
                      >
                        {badgeBayar.label}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-medium text-papua-green-dark">
                      Kamar bersih & siap menerima tamu baru
                    </span>
                    {nextGuest && (
                      <span className="text-[10px] md:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/80 border border-papua-primary/10 text-papua-primary">
                        Berikutnya: {nextGuest.nama_tamu} ({formatDate(nextGuest.tgl_checkin)})
                      </span>
                    )}
                  </div>
                )}
              </div>

              <ListCardActions>
                {isOccupied && activeGuest ? (
                  <div className="flex items-center gap-1.5 w-full">
                    <Link
                      href={activeGuest.id ? `/reservasi/${activeGuest.id}` : "/reservasi"}
                      className="flex-1 text-center py-1.5 px-2.5 rounded-full bg-white border border-papua-primary/15 hover:bg-papua-primary/5 text-papua-primary text-[11px] md:text-xs font-bold transition-colors"
                    >
                      Lihat Rincian
                    </Link>
                    {activeGuest.no_hp && (
                      <a
                        href={`https://wa.me/${activeGuest.no_hp.replace(/[^0-9]/g, "").replace(/^0/, "62")}?text=Halo%20${encodeURIComponent(activeGuest.nama_tamu)},%20kami%20dari%20Homestay%20ARUM...`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-full bg-papua-green hover:bg-papua-green-dark text-white text-[11px] md:text-xs font-bold transition-colors"
                      >
                        WA Tamu
                      </a>
                    )}
                  </div>
                ) : (
                  <ActionChip
                    href="/reservasi"
                    variant="primary"
                    icon={PlusIcon}
                    className="w-full justify-center !py-1.5 !text-[11px] md:!text-xs"
                  >
                    Pesan Kamar Ini
                  </ActionChip>
                )}
              </ListCardActions>
            </ListCard>
          );
        })}
      </CardList>
    </Tile>
  );
}
