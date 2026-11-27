"use client";

import React, { useState, useEffect, useMemo } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, where, doc, updateDoc } from "firebase/firestore";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "../ui/table";
import {
  Tile,
  TileHeader,
  ActionChip,
  Segmented,
  inputKelas,
  EmptyState,
  LoadingTile,
  CardList,
  ListCard,
  ListCardHeader,
  ListCardActions,
} from "@/components/ui/bento";
import { getStatusReservasiLabel, formatDate, formatRupiah } from "@/utils/reservationUtils";
import { useAutoArchiveReservations } from "@/hooks/useAutoArchive";
import { GroupIcon, PlusIcon, DocsIcon } from "@/icons";

export interface GuestReservation {
  id: string;
  nama_tamu: string;
  no_hp: string;
  id_kamar: string;
  tgl_checkin: string;
  tgl_checkout: string;
  status_reservasi?: "Aktif" | "DP" | "Selesai" | "Batal";
  status_bayar: string;
  total_tagihan: string;
  jumlah_tamu?: string | number;
  sumber_booking?: string;
  jam_kedatangan?: string;
}

interface RecentOrdersGuestProps {
  reservations?: GuestReservation[];
}

export default function RecentOrdersGuest({
  reservations: propReservations,
}: RecentOrdersGuestProps = {}) {
  const [internalList, setInternalList] = useState<GuestReservation[]>([]);
  const [isLoading, setIsLoading] = useState(!propReservations);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "inhouse" | "unpaid" | "upcoming">("all");

  useAutoArchiveReservations();

  useEffect(() => {
    if (propReservations) {
      const activeOrDp = propReservations.filter(
        (r) => !r.status_reservasi || r.status_reservasi === "Aktif" || r.status_reservasi === "DP"
      );
      activeOrDp.sort(
        (a, b) => new Date(a.tgl_checkin).getTime() - new Date(b.tgl_checkin).getTime()
      );
      setInternalList(activeOrDp);
      setIsLoading(false);
      return;
    }

    const q = query(
      collection(db, "reservasi"),
      where("status_reservasi", "in", ["Aktif", "DP"])
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(
          (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as GuestReservation)
        );
        data.sort(
          (a, b) => new Date(a.tgl_checkin).getTime() - new Date(b.tgl_checkin).getTime()
        );
        setInternalList(data);
        setIsLoading(false);
      },
      (error) => {
        console.warn("Firestore onSnapshot error:", error.message);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [propReservations]);

  const guestList = internalList;

  const getStatusColor = (status: string) => {
    if (status === "Lunas") return "bg-papua-green/10 text-papua-green-dark border-papua-green/25";
    if (status === "DP" || status === "DP/Uang Muka")
      return "bg-papua-accent/20 text-papua-primary-dark border-papua-accent/40";
    return "bg-papua-red/10 text-papua-red-dark border-papua-red/25";
  };

  const getOtaColor = (source?: string) => {
    const s = (source || "").toLowerCase();
    if (s.includes("traveloka")) return "bg-sky-50 text-sky-700 border-sky-200";
    if (s.includes("booking")) return "bg-blue-50 text-blue-700 border-blue-200";
    if (s.includes("agoda")) return "bg-rose-50 text-rose-700 border-rose-200";
    if (s.includes("airbnb")) return "bg-pink-50 text-pink-700 border-pink-200";
    if (s.includes("tiket")) return "bg-amber-50 text-amber-800 border-amber-200";
    return "bg-papua-primary/5 text-papua-primary border-papua-primary/15";
  };

  const getJumlahMalam = (inDate: string, outDate: string) => {
    if (!inDate || !outDate) return "-";
    const diff = new Date(outDate).getTime() - new Date(inDate).getTime();
    const days = diff / (1000 * 3600 * 24);
    return days > 0 ? `${Math.ceil(days)} Malam` : "-";
  };

  const handleQuickSettle = async (guest: GuestReservation) => {
    if (!guest.id) return;
    const confirmSettle = window.confirm(
      `Konfirmasi pelunasan untuk ${guest.nama_tamu}?\nStatus pembayaran akan diubah menjadi "Lunas".`
    );
    if (!confirmSettle) return;

    try {
      await updateDoc(doc(db, "reservasi", guest.id), {
        status_bayar: "Lunas",
        nominal_dp: guest.total_tagihan,
        sisa_tagihan: 0,
        updated_at: new Date().toISOString(),
      });
      alert(`✅ Pembayaran tamu ${guest.nama_tamu} berhasil dilunasi.`);
    } catch (err) {
      console.error("Gagal melunasi:", err);
      alert("❌ Gagal memperbarui status pembayaran.");
    }
  };

  const filteredGuests = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return guestList.filter((guest) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !searchQuery ||
        guest.nama_tamu?.toLowerCase().includes(q) ||
        guest.no_hp?.toLowerCase().includes(q) ||
        guest.id_kamar?.toLowerCase().includes(q) ||
        guest.sumber_booking?.toLowerCase().includes(q);

      if (!matchSearch) return false;

      const checkIn = new Date(guest.tgl_checkin);
      checkIn.setHours(0, 0, 0, 0);
      const checkOut = new Date(guest.tgl_checkout);
      checkOut.setHours(0, 0, 0, 0);

      if (filterTab === "inhouse") return today >= checkIn && today < checkOut;
      if (filterTab === "unpaid") return guest.status_bayar !== "Lunas";
      if (filterTab === "upcoming") return checkIn > today;

      return true;
    });
  }, [guestList, searchQuery, filterTab]);

  if (isLoading) {
    return <LoadingTile size="full" text="Memuat data tamu..." />;
  }

  return (
    <Tile size="full">
      <TileHeader
        icon={GroupIcon}
        title={`Daftar Tamu Aktif & DP (${guestList.length})`}
        subtitle="Kelola tamu yang sedang menginap, menunggu pelunasan, atau akan segera tiba."
        action={
          <ActionChip href="/reservasi" variant="primary" icon={PlusIcon} className="!py-1.5 !px-3.5 !text-xs">
            Reservasi Baru
          </ActionChip>
        }
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 mb-4 border-b border-papua-primary/10">
        <Segmented
          value={filterTab}
          onChange={setFilterTab}
          options={[
            { value: "all", label: `Semua (${guestList.length})` },
            { value: "inhouse", label: "Sedang Menginap" },
            { value: "unpaid", label: "Menunggu Pelunasan" },
            { value: "upcoming", label: "Mendatang" },
          ]}
        />
        <div className="w-full md:w-72">
          <input
            type="text"
            placeholder="Cari nama, kamar, no HP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`${inputKelas} !py-2 !text-xs`}
          />
        </div>
      </div>

      {filteredGuests.length === 0 ? (
        <EmptyState icon={DocsIcon} title="Tidak ada data tamu yang cocok">
          Coba ubah kata kunci pencarian atau tab filter di atas.
        </EmptyState>
      ) : (
        <>
          {/* DAFTAR KARTU MOBILE */}
          <CardList columns={1} className="sm:hidden">
            {filteredGuests.map((guest) => {
              const waNumber = guest.no_hp
                ? guest.no_hp.replace(/[^0-9]/g, "").replace(/^0/, "62")
                : "";
              return (
                <ListCard key={guest.id} tone="soft">
                  <ListCardHeader
                    avatar={guest.nama_tamu?.charAt(0).toUpperCase() || "T"}
                    title={guest.nama_tamu}
                    subtitle={`${guest.jumlah_tamu ? `${guest.jumlah_tamu} Tamu` : "1 Tamu"} • ${guest.sumber_booking || "Langsung"}`}
                    badge={
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${getStatusColor(
                          guest.status_bayar
                        )}`}
                      >
                        {guest.status_bayar}
                      </span>
                    }
                  />

                  <div className="grid grid-cols-3 gap-1.5 text-[11px] pt-2 mt-2 border-t border-papua-primary/10">
                    <div className="min-w-0">
                      <span className="text-[9px] text-papua-primary/50 font-bold uppercase block">
                        Kamar
                      </span>
                      <span className="font-bold text-papua-primary leading-tight block break-words">
                        {guest.id_kamar}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] text-papua-primary/50 font-bold uppercase block">
                        Check-in
                      </span>
                      <span className="font-semibold text-papua-primary/80 leading-tight block">
                        {formatDate(guest.tgl_checkin)}
                      </span>
                    </div>
                    <div className="text-right min-w-0">
                      <span className="text-[9px] text-papua-primary/50 font-bold uppercase block">
                        Tagihan
                      </span>
                      <span className="font-bold text-papua-primary tabular-nums block">
                        {formatRupiah(guest.total_tagihan)}
                      </span>
                    </div>
                  </div>

                  <ListCardActions>
                    <div className="flex items-center gap-1.5 flex-wrap w-full">
                      {guest.status_bayar !== "Lunas" && (
                        <button
                          type="button"
                          onClick={() => handleQuickSettle(guest)}
                          className="py-1 px-2.5 rounded-full bg-papua-green/10 text-papua-green-dark hover:bg-papua-green/20 border border-papua-green/25 text-[11px] font-bold"
                        >
                          ⚡ Lunaskan
                        </button>
                      )}
                      {waNumber && (
                        <a
                          href={`https://wa.me/${waNumber}?text=Halo%20${encodeURIComponent(guest.nama_tamu)},%20kami%20dari%20Homestay%20ARUM...`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 py-1 px-2.5 rounded-full bg-papua-green hover:bg-papua-green-dark text-white text-[11px] font-bold text-center"
                        >
                          WA Tamu
                        </a>
                      )}
                      <Link
                        href={guest.id ? `/reservasi/${guest.id}` : "/reservasi"}
                        className="py-1 px-3 rounded-full bg-white border border-papua-primary/15 hover:bg-papua-primary/5 text-papua-primary text-[11px] font-bold"
                      >
                        Detail
                      </Link>
                    </div>
                  </ListCardActions>
                </ListCard>
              );
            })}
          </CardList>

          {/* TABEL DESKTOP */}
          <div className="max-w-full overflow-x-auto hidden sm:block">
            <Table>
              <TableHeader className="border-papua-primary/10 border-y bg-[#FAF7F2]">
                <TableRow>
                  <TableCell isHeader className="py-3.5 font-bold text-papua-primary/70 text-start text-xs uppercase tracking-wider">
                    Tamu & Kontak
                  </TableCell>
                  <TableCell isHeader className="py-3.5 font-bold text-papua-primary/70 text-start text-xs uppercase tracking-wider">
                    Kamar & Saluran
                  </TableCell>
                  <TableCell isHeader className="py-3.5 font-bold text-papua-primary/70 text-start text-xs uppercase tracking-wider">
                    Check-in / Check-out
                  </TableCell>
                  <TableCell isHeader className="py-3.5 font-bold text-papua-primary/70 text-start text-xs uppercase tracking-wider">
                    Durasi
                  </TableCell>
                  <TableCell isHeader className="py-3.5 font-bold text-papua-primary/70 text-center text-xs uppercase tracking-wider">
                    Status
                  </TableCell>
                  <TableCell isHeader className="py-3.5 font-bold text-papua-primary/70 text-center text-xs uppercase tracking-wider">
                    Pembayaran
                  </TableCell>
                  <TableCell isHeader className="py-3.5 font-bold text-papua-primary/70 text-end text-xs uppercase tracking-wider">
                    Aksi
                  </TableCell>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredGuests.map((guest) => {
                  const waNumber = guest.no_hp
                    ? guest.no_hp.replace(/[^0-9]/g, "").replace(/^0/, "62")
                    : "";
                  return (
                    <TableRow
                      key={guest.id}
                      className="border-papua-primary/10 border-b hover:bg-[#FAF7F2]/60 transition-colors"
                    >
                      <TableCell className="py-3 text-start">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-papua-primary/10 text-papua-primary font-bold text-xs flex items-center justify-center shrink-0">
                            {guest.nama_tamu?.charAt(0).toUpperCase() || "T"}
                          </div>
                          <div>
                            <span className="font-bold text-papua-primary block text-sm">
                              {guest.nama_tamu}
                            </span>
                            <div className="flex items-center gap-2 text-xs text-papua-primary/60">
                              <span>{guest.no_hp || "-"}</span>
                              {guest.jumlah_tamu && <span>• {guest.jumlah_tamu} Tamu</span>}
                            </div>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-3 text-start">
                        <span className="text-xs font-bold text-papua-primary block">
                          {guest.id_kamar}
                        </span>
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border mt-0.5 ${getOtaColor(
                            guest.sumber_booking
                          )}`}
                        >
                          {guest.sumber_booking || "Langsung"}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 text-start text-xs">
                        <div className="text-papua-primary font-medium">
                          In: {formatDate(guest.tgl_checkin)}
                        </div>
                        <div className="text-papua-primary/60 mt-0.5">
                          Out: {formatDate(guest.tgl_checkout)}
                        </div>
                      </TableCell>

                      <TableCell className="py-3 text-start">
                        <span className="inline-flex items-center py-1 px-2.5 rounded-full text-xs font-bold bg-papua-primary/5 text-papua-primary border border-papua-primary/15">
                          {getJumlahMalam(guest.tgl_checkin, guest.tgl_checkout)}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 text-center">
                        <span
                          className={`inline-flex items-center py-1 px-2.5 rounded-full text-xs font-bold border ${
                            getStatusReservasiLabel(guest.status_reservasi).color
                          }`}
                        >
                          {getStatusReservasiLabel(guest.status_reservasi).label}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 text-center">
                        <span
                          className={`inline-flex items-center py-0.5 px-2.5 rounded-full text-xs font-bold border ${getStatusColor(
                            guest.status_bayar
                          )}`}
                        >
                          {guest.status_bayar}
                        </span>
                        <span className="text-xs font-bold text-papua-primary block mt-1">
                          {formatRupiah(guest.total_tagihan)}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 text-end">
                        <div className="flex items-center justify-end gap-1.5">
                          {guest.status_bayar !== "Lunas" && (
                            <button
                              type="button"
                              onClick={() => handleQuickSettle(guest)}
                              className="px-3 py-1.5 rounded-full bg-papua-green/10 text-papua-green-dark hover:bg-papua-green/20 font-bold text-xs border border-papua-green/25 transition"
                            >
                              ⚡ Lunaskan
                            </button>
                          )}
                          {waNumber && (
                            <a
                              href={`https://wa.me/${waNumber}?text=Halo%20${encodeURIComponent(guest.nama_tamu)},%20kami%20dari%20Homestay%20ARUM...`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-full bg-papua-green hover:bg-papua-green-dark text-white text-xs font-bold transition"
                            >
                              WA
                            </a>
                          )}
                          <Link
                            href={guest.id ? `/reservasi/${guest.id}` : "/reservasi"}
                            className="px-3 py-1.5 rounded-full bg-white border border-papua-primary/15 hover:bg-papua-primary/5 text-papua-primary text-xs font-bold transition"
                          >
                            Detail
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </Tile>
  );
}
