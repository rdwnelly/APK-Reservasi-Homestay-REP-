"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, where, deleteDoc, doc } from "firebase/firestore";
import {
  getStatusReservasiLabel,
  checkAndUpdateReservationStatus,
  formatDate,
  getTutupBukuRange,
} from "@/utils/reservationUtils";
import { exportRiwayatTutupBukuPDF } from "@/utils/pdfExportUtils";
import {
  BentoGrid,
  Tile,
  TileHeader,
  StatTile,
  PageHeader,
  ActionChip,
  Segmented,
  Field,
  inputKelas,
  EmptyState,
  LoadingTile,
  CardList,
  ListCard,
  ListCardHeader,
  ListCardActions,
} from "@/components/ui/bento";
import {
  DocsIcon,
  DownloadIcon,
  CalenderIcon,
  DollarLineIcon,
  TimeIcon,
  AlertIcon,
  GroupIcon,
  InfoIcon,
  TrashBinIcon,
} from "@/icons";

interface RiwayatReservasi {
  id: string;
  nama_tamu: string;
  no_hp: string;
  id_kamar: string;
  sumber_booking?: string;
  tgl_checkin: string;
  tgl_checkout: string;
  jam_kedatangan?: string;
  status_reservasi?: "Selesai" | "Batal";
  status_bayar: string;
  total_tagihan: string;
  jumlah_tamu?: string | number;
  updated_at?: string;
}

export default function RiwayatKunjunganPage() {
  const [riwayatList, setRiwayatList] = useState<RiwayatReservasi[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [filterMode, setFilterMode] = useState<"tutup_buku" | "bulanan" | "kustom">("tutup_buku");

  const defaultTutupBuku = useMemo(() => {
    const [yStr, mStr] = selectedMonth.split("-");
    const now = new Date();
    const y = Number(yStr) || now.getFullYear();
    const m = Number(mStr) || now.getMonth() + 1;
    return getTutupBukuRange(y, m);
  }, [selectedMonth]);

  const [startDate, setStartDate] = useState<string>(defaultTutupBuku.startDate);
  const [endDate, setEndDate] = useState<string>(defaultTutupBuku.endDate);

  useEffect(() => {
    if (filterMode === "tutup_buku") {
      setStartDate(defaultTutupBuku.startDate);
      setEndDate(defaultTutupBuku.endDate);
    } else if (filterMode === "bulanan") {
      const [y, m] = selectedMonth.split("-");
      if (y && m) {
        const lastDay = new Date(Number(y), Number(m), 0).getDate();
        setStartDate(`${y}-${m}-01`);
        setEndDate(`${y}-${m}-${String(lastDay).padStart(2, "0")}`);
      }
    }
  }, [selectedMonth, filterMode, defaultTutupBuku]);

  const [selectedItemToDelete, setSelectedItemToDelete] =
    useState<RiwayatReservasi | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pressingId, setPressingId] = useState<string | null>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);

  const startLongPress = (item: RiwayatReservasi) => {
    setPressingId(item.id);
    longPressTimerRef.current = setTimeout(() => {
      if (typeof window !== "undefined" && navigator.vibrate) {
        navigator.vibrate(60);
      }
      setSelectedItemToDelete(item);
      setPressingId(null);
    }, 600);
  };

  const cancelLongPress = () => {
    setPressingId(null);
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleDeleteItem = async () => {
    if (!selectedItemToDelete) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, "reservasi", selectedItemToDelete.id));
      setSelectedItemToDelete(null);
    } catch (error) {
      console.error("Error deleting document: ", error);
      alert("❌ Gagal menghapus data riwayat kunjungan. Silakan coba lagi.");
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    checkAndUpdateReservationStatus();

    const q = query(
      collection(db, "reservasi"),
      where("status_reservasi", "in", ["Selesai", "Batal"])
    );

    let isMounted = true;
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!isMounted) return;
        const data = snapshot.docs.map(
          (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as RiwayatReservasi)
        );
        data.sort(
          (a, b) => new Date(b.tgl_checkout).getTime() - new Date(a.tgl_checkout).getTime()
        );
        setRiwayatList(data);
        setIsLoading(false);
      },
      (error) => {
        if (!isMounted) return;
        console.warn("Firestore onSnapshot error:", error.message);
        setIsLoading(false);
      }
    );

    return () => {
      isMounted = false;
      try {
        unsubscribe();
      } catch {
        // ignore
      }
    };
  }, []);

  const filteredRiwayat = useMemo(() => {
    return riwayatList.filter((item) => {
      const dateToCheck = item.tgl_checkout || item.tgl_checkin;
      if (!dateToCheck) return false;
      return dateToCheck >= startDate && dateToCheck <= endDate;
    });
  }, [riwayatList, startDate, endDate]);

  const getStatusColor = (status: string) => {
    if (status === "Lunas")
      return "bg-papua-green/10 text-papua-green-dark border-papua-green/25";
    if (status === "DP" || status === "DP/Uang Muka")
      return "bg-papua-accent/20 text-papua-primary-dark border-papua-accent/40";
    return "bg-papua-red/10 text-papua-red-dark border-papua-red/25";
  };

  const getSumberBadge = (sumber?: string) => {
    const name = sumber || "Langsung";
    const lower = name.toLowerCase();
    if (lower.includes("traveloka")) return "bg-sky-50 text-sky-700 border-sky-200";
    if (lower.includes("tiket")) return "bg-amber-50 text-amber-800 border-amber-200";
    if (lower.includes("agoda")) return "bg-rose-50 text-rose-700 border-rose-200";
    if (lower.includes("airbnb")) return "bg-pink-50 text-pink-700 border-pink-200";
    if (lower.includes("booking")) return "bg-blue-50 text-blue-700 border-blue-200";
    return "bg-papua-primary/5 text-papua-primary border-papua-primary/15";
  };

  const getJumlahMalam = (inDate: string, outDate: string) => {
    if (!inDate || !outDate) return "-";
    const diff = new Date(outDate).getTime() - new Date(inDate).getTime();
    const days = diff / (1000 * 3600 * 24);
    return days > 0 ? `${Math.ceil(days)} Malam` : "-";
  };

  const totals = useMemo(() => {
    return filteredRiwayat.reduce(
      (acc, item) => {
        const amount =
          Number(item.total_tagihan?.replace?.(/[^0-9-]/g, "") || item.total_tagihan) || 0;
        const status = item.status_bayar?.toLowerCase() || "";

        if (status === "lunas") {
          acc.pemasukanLunas += amount;
          acc.totalCash += amount;
        } else if (status.includes("dp")) {
          acc.totalDP += amount;
          acc.totalCash += amount;
        } else if (status === "batal") {
          acc.totalBatal += amount;
        } else {
          acc.piutangBelumBayar += amount;
        }

        acc.totalGuests += Number(item.jumlah_tamu) || 1;
        return acc;
      },
      {
        pemasukanLunas: 0,
        totalDP: 0,
        piutangBelumBayar: 0,
        totalCash: 0,
        totalBatal: 0,
        totalGuests: 0,
      }
    );
  }, [filteredRiwayat]);

  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(angka);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <PageHeader
        icon={DocsIcon}
        title="Riwayat Kunjungan & Tutup Buku"
        subtitle="Arsip kunjungan & rekapitulasi keuangan periode Tutup Buku (Tgl 18 s/d 17)."
        actions={
          <ActionChip
            variant="red"
            icon={DownloadIcon}
            onClick={() => exportRiwayatTutupBukuPDF(filteredRiwayat, startDate, endDate, totals)}
          >
            Download PDF Tutup Buku
          </ActionChip>
        }
      />

      {isLoading ? (
        <BentoGrid>
          <LoadingTile size="full" text="Memuat riwayat kunjungan..." />
        </BentoGrid>
      ) : (
        <BentoGrid>
          {/* PANEL FILTER PERIODE */}
          <Tile size="full">
            <TileHeader
              icon={CalenderIcon}
              title="Filter Periode Laporan Tutup Buku"
              subtitle="Menyaring data kunjungan & keuangan pada rentang Tanggal Mulai (18) sampai Tanggal Akhir (17)."
              action={
                <Segmented
                  value={filterMode}
                  onChange={setFilterMode}
                  options={[
                    { value: "tutup_buku", label: "Tutup Buku" },
                    { value: "bulanan", label: "Bulanan" },
                    { value: "kustom", label: "Custom" },
                  ]}
                />
              }
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
              <Field label="Bulan Acuan">
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className={inputKelas}
                />
              </Field>
              <Field label="Tanggal Mulai (Tgl 18)">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setFilterMode("kustom");
                  }}
                  className={inputKelas}
                />
              </Field>
              <Field label="Tanggal Akhir (Tgl 17)">
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setFilterMode("kustom");
                  }}
                  className={inputKelas}
                />
              </Field>
            </div>

            <div className="mt-3 rounded-xl md:rounded-2xl bg-[#FAF7F2] p-2.5 md:p-3 border border-papua-primary/10 flex flex-col sm:flex-row sm:items-center justify-between text-[11px] md:text-xs gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-papua-primary">Rentang Tutup Buku:</span>
                <span className="font-semibold bg-white px-2.5 py-0.5 rounded-full border border-papua-primary/15">
                  {formatDate(startDate)} s/d {formatDate(endDate)}
                </span>
              </div>
              <span className="font-bold text-[10.5px] md:text-[11px] bg-papua-primary text-white px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                {filteredRiwayat.length} Reservasi
              </span>
            </div>
          </Tile>

          {/* 4 UBIN KEUANGAN + 1 UBIN ARSIP */}
          <StatTile
            size="xs"
            label="Pemasukan (Lunas)"
            value={formatRupiah(totals.pemasukanLunas)}
            icon={DollarLineIcon}
            tone="greenSoft"
            hint="Status Lunas 18-17"
          />
          <StatTile
            size="xs"
            label="DP (Uang Muka)"
            value={formatRupiah(totals.totalDP)}
            icon={TimeIcon}
            tone="accentSoft"
            hint="Uang muka masuk"
          />
          <StatTile
            size="xs"
            label="Piutang (Belum Bayar)"
            value={formatRupiah(totals.piutangBelumBayar)}
            icon={AlertIcon}
            tone="redSoft"
            hint="Sisa tagihan tamu"
          />
          <StatTile
            size="xs"
            label="Total Tamu"
            value={`${totals.totalGuests} Orang`}
            icon={GroupIcon}
            hint={`${filteredRiwayat.length} reservasi`}
          />
          <StatTile
            size="side"
            label="Kas Masuk (Lunas + DP)"
            value={formatRupiah(totals.totalCash)}
            icon={DollarLineIcon}
            tone="soft"
            hint="Tahan tekan lama baris untuk hapus arsip"
          />

          {/* DAFTAR KARTU & TABEL ARSIP */}
          <Tile size="full">
            <TileHeader
              icon={DocsIcon}
              title={`Arsip Kunjungan (${filteredRiwayat.length})`}
              subtitle="Ketuk ikon hapus atau tahan tekan lama baris untuk menghapus arsip kunjungan."
            />

            {filteredRiwayat.length === 0 ? (
              <EmptyState icon={DocsIcon} title="Tidak ada data kunjungan">
                Belum ada tamu yang checkout pada periode ini.
              </EmptyState>
            ) : (
              <>
                <CardList columns={1} className="lg:hidden">
                  {filteredRiwayat.map((item) => (
                    <ListCard
                      key={item.id}
                      tone="soft"
                      active={pressingId === item.id}
                      onTouchStart={() => startLongPress(item)}
                      onTouchEnd={cancelLongPress}
                      onTouchMove={cancelLongPress}
                    >
                      <ListCardHeader
                        avatar={item.nama_tamu?.charAt(0).toUpperCase() || "T"}
                        title={item.nama_tamu}
                        subtitle={`#${item.id?.slice(0, 6).toUpperCase()} • ${item.no_hp || "-"}`}
                        badge={
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${getStatusColor(
                              item.status_bayar
                            )}`}
                          >
                            {item.status_bayar}
                          </span>
                        }
                      />
                      <div className="grid grid-cols-2 gap-1.5 text-[11px] mt-2.5">
                        <div className="rounded-xl bg-white p-2 border border-papua-primary/10">
                          <span className="text-[9px] uppercase font-bold text-papua-primary/50 block">
                            Kamar & Sumber
                          </span>
                          <span className="font-bold text-papua-primary block leading-tight break-words">
                            {item.id_kamar}
                          </span>
                          <span className="text-[10px] text-papua-primary/65">
                            {item.sumber_booking || "Langsung"}
                          </span>
                        </div>
                        <div className="rounded-xl bg-white p-2 border border-papua-primary/10">
                          <span className="text-[9px] uppercase font-bold text-papua-primary/50 block">
                            Jadwal & Tagihan
                          </span>
                          <span className="font-semibold text-papua-primary block text-[10.5px] leading-tight">
                            {formatDate(item.tgl_checkin)} – {formatDate(item.tgl_checkout)}
                          </span>
                          <span className="font-extrabold text-papua-primary tabular-nums">
                            {item.total_tagihan ? formatRupiah(Number(item.total_tagihan)) : "-"}
                          </span>
                        </div>
                      </div>
                      <ListCardActions>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                            getStatusReservasiLabel(item.status_reservasi).color
                          }`}
                        >
                          {getStatusReservasiLabel(item.status_reservasi).label}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedItemToDelete(item)}
                          className="inline-flex items-center gap-1 rounded-full bg-papua-red/10 px-3 py-1.5 text-xs font-bold text-papua-red-dark hover:bg-papua-red/20 transition"
                        >
                          <TrashBinIcon className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      </ListCardActions>
                    </ListCard>
                  ))}
                </CardList>

                <div className="hidden lg:block w-full overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left text-sm text-papua-primary/70 border-collapse">
                    <thead className="bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-papua-primary/70 font-bold border-y border-papua-primary/10">
                      <tr>
                        <th className="px-4 py-3.5 whitespace-nowrap">ID & Nama Tamu</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">No. HP</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Kamar</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Sumber (OTA)</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Check-in / Out</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Durasi</th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-center">Tagihan</th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-center">Status</th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-center">Pembayaran</th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-papua-primary/10">
                      {filteredRiwayat.map((item) => (
                        <tr
                          key={item.id}
                          onMouseDown={() => startLongPress(item)}
                          onMouseUp={cancelLongPress}
                          onMouseLeave={cancelLongPress}
                          className={`select-none cursor-pointer transition-colors ${
                            pressingId === item.id
                              ? "bg-papua-red/10"
                              : "hover:bg-[#FAF7F2]/60"
                          }`}
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="text-[10px] font-bold text-papua-primary/45">
                              #{item.id?.slice(0, 6).toUpperCase()}
                            </p>
                            <p className="font-bold text-papua-primary">{item.nama_tamu}</p>
                            <p className="text-xs text-papua-primary/60">
                              {item.jumlah_tamu ? `${item.jumlah_tamu} orang` : "-"}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs text-papua-primary">
                            {item.no_hp}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs font-semibold text-papua-primary">
                            {item.id_kamar}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${getSumberBadge(
                                item.sumber_booking
                              )}`}
                            >
                              {item.sumber_booking || "Langsung"}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                            <p className="font-medium text-papua-primary">
                              {formatDate(item.tgl_checkin)}
                            </p>
                            <p className="text-papua-primary/60">
                              {formatDate(item.tgl_checkout)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-full bg-papua-primary/5 border border-papua-primary/15 px-2.5 py-0.5 text-[10px] font-bold text-papua-primary">
                              {getJumlahMalam(item.tgl_checkin, item.tgl_checkout)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-center font-bold text-papua-primary">
                            {item.total_tagihan
                              ? formatRupiah(Number(item.total_tagihan))
                              : "-"}
                          </td>
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                                getStatusReservasiLabel(item.status_reservasi).color
                              }`}
                            >
                              {getStatusReservasiLabel(item.status_reservasi).label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${getStatusColor(
                                item.status_bayar
                              )}`}
                            >
                              {item.status_bayar}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedItemToDelete(item);
                              }}
                              className="inline-flex items-center justify-center p-2 text-papua-primary/50 hover:text-papua-red hover:bg-papua-red/10 rounded-full transition-colors"
                              title="Hapus arsip"
                            >
                              <TrashBinIcon className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Tile>

          {/* INFO TAMBAHAN */}
          <Tile size="full" tone="soft">
            <TileHeader icon={InfoIcon} title="Tentang Riwayat Kunjungan" />
            <ul className="text-xs md:text-sm text-papua-primary/80 list-disc ml-4 space-y-1.5 leading-relaxed">
              <li>
                Data di halaman ini merupakan arsip tamu yang sudah checkout atau reservasi
                dibatalkan.
              </li>
              <li>
                Sistem secara otomatis memindahkan tamu ke status <strong>Selesai</strong> ketika
                tanggal checkout sudah lewat.
              </li>
              <li>
                Tahan tekan lama pada baris/kartu (atau ketuk ikon hapus) untuk menghapus riwayat
                kunjungan.
              </li>
            </ul>
          </Tile>
        </BentoGrid>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {selectedItemToDelete && (
        <div className="fixed inset-0 z-99999 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-papua-primary/15 space-y-4">
            <div className="flex items-center gap-3 text-papua-red-dark">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-papua-red/10">
                <TrashBinIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-papua-primary">
                  Hapus Riwayat Kunjungan
                </h3>
                <p className="text-xs text-papua-primary/65">
                  Apakah Anda yakin ingin menghapus data ini?
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] p-4 space-y-2 border border-papua-primary/10 text-xs">
              <div className="flex justify-between">
                <span className="text-papua-primary/60">Nama Tamu:</span>
                <span className="font-bold text-papua-primary">
                  {selectedItemToDelete.nama_tamu}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-papua-primary/60">Kamar:</span>
                <span className="font-semibold text-papua-primary">
                  {selectedItemToDelete.id_kamar}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-papua-primary/60">Jadwal:</span>
                <span className="font-medium text-papua-primary">
                  {formatDate(selectedItemToDelete.tgl_checkin)} -{" "}
                  {formatDate(selectedItemToDelete.tgl_checkout)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-papua-primary/60">Total Tagihan:</span>
                <span className="font-bold text-papua-green-dark">
                  {selectedItemToDelete.total_tagihan
                    ? formatRupiah(Number(selectedItemToDelete.total_tagihan))
                    : "-"}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <ActionChip
                variant="ghost"
                disabled={isDeleting}
                onClick={() => setSelectedItemToDelete(null)}
              >
                Batal
              </ActionChip>
              <ActionChip variant="red" disabled={isDeleting} onClick={handleDeleteItem}>
                {isDeleting ? "Menghapus..." : "Ya, Hapus Data"}
              </ActionChip>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
