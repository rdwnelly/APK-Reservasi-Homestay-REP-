"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import {
  formatDate,
  formatRupiah,
  parseNominal,
  calculateSisaTagihan,
  getStatusBayarBadge,
  calculateNights,
  ReservationData,
} from "@/utils/reservationUtils";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import {
  BentoGrid,
  Tile,
  TileHeader,
  StatTile,
  PageHeader,
  ActionChip,
  LoadingTile,
} from "@/components/ui/bento";
import {
  BoxIconLine,
  ChevronLeftIcon,
  UserIcon,
  DollarLineIcon,
  TimeIcon,
  CheckCircleIcon,
} from "@/icons";

export default function BookingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [data, setData] = useState<ReservationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchDetail = async () => {
    if (!params.id) return;
    try {
      const docRef = doc(db, "reservasi", params.id as string);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        setData({ id: docSnap.id, ...docSnap.data() } as ReservationData);
      } else {
        alert("Data reservasi tidak ditemukan.");
        router.push("/reservasi");
      }
    } catch (error) {
      console.error("Error mengambil data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [params.id, router]);

  const handleQuickSettle = async () => {
    if (!data?.id) return;
    const total = parseNominal(data.total_tagihan);
    const confirmSettle = window.confirm(
      `Konfirmasi pelunasan untuk ${data.nama_tamu}?\nTotal Tagihan: ${formatRupiah(total)}\n\nStatus akan diubah menjadi "Lunas" dan sisa tagihan menjadi Rp 0.`
    );
    if (!confirmSettle) return;

    setIsUpdating(true);
    try {
      await updateDoc(doc(db, "reservasi", data.id), {
        status_bayar: "Lunas",
        nominal_dp: total,
        sisa_tagihan: 0,
        updated_at: new Date().toISOString(),
      });
      alert("✅ Pembayaran berhasil dilunasi.");
      await fetchDetail();
    } catch (err) {
      console.error("Gagal melunasi:", err);
      alert("❌ Terjadi kesalahan saat memperbarui status.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancelReservation = async () => {
    if (!data?.id) return;
    const confirmCancel = window.confirm(
      `⚠️ KONFIRMASI PEMBATALAN:\n\nApakah Anda yakin ingin membatalkan reservasi tamu "${data.nama_tamu}" (${data.id_kamar})?\n\n• Uang pemasukan dan piutang otomatis DIKURANGI / DIHAPUS dari laporan pendapatan & dashboard.\n• Kamar akan berstatus kosong kembali.`
    );
    if (!confirmCancel) return;

    setIsUpdating(true);
    try {
      await updateDoc(doc(db, "reservasi", data.id), {
        status_reservasi: "Batal",
        status_bayar: "Batal",
        nominal_dp: 0,
        sisa_tagihan: 0,
        updated_at: new Date().toISOString(),
      });
      alert(
        "✅ Reservasi telah dibatalkan. Pemasukan otomatis berkurang dari seluruh laporan."
      );
      await fetchDetail();
    } catch (err) {
      console.error("Gagal membatalkan:", err);
      alert("❌ Gagal membatalkan reservasi.");
    } finally {
      setIsUpdating(false);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader
          icon={BoxIconLine}
          title="Detail Pemesanan Kamar"
          subtitle="Memuat rincian tamu dan status pembayaran..."
        />
        <BentoGrid>
          <LoadingTile size="full" text="Memuat rincian data reservasi..." />
        </BentoGrid>
      </div>
    );
  }

  if (!data) return null;

  const total = parseNominal(data.total_tagihan);
  const dp = parseNominal(data.nominal_dp);
  const sisa = calculateSisaTagihan(
    total,
    dp > 0 ? dp : data.status_bayar === "Lunas" ? total : 0
  );
  const badgeBayar = getStatusBayarBadge(data.status_bayar, data.sumber_booking, data.tgl_checkout);
  const nights = calculateNights(data.tgl_checkin, data.tgl_checkout);

  const phone = data.no_hp
    ? data.no_hp.replace(/[^0-9]/g, "").replace(/^0/, "62")
    : "";
  const waLink = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(
        `Halo ${data.nama_tamu}, kami dari Homestay ARUM ingin mengonfirmasi reservasi kamar ${data.id_kamar} untuk tanggal ${formatDate(data.tgl_checkin)} s/d ${formatDate(data.tgl_checkout)}.`
      )}`
    : "#";

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <PageHeader
        icon={BoxIconLine}
        title={data.nama_tamu}
        subtitle={`Homestay ARUM • #${data.id?.slice(0, 8).toUpperCase()} • ${
          data.sumber_booking || "Langsung"
        }`}
        actions={
          <>
            <ActionChip icon={ChevronLeftIcon} onClick={() => router.back()}>
              Kembali
            </ActionChip>
            {phone && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold whitespace-nowrap bg-papua-green text-white hover:bg-papua-green-dark transition-colors"
              >
                Hubungi WhatsApp
              </a>
            )}
            {data.status_bayar !== "Lunas" && data.status_reservasi !== "Batal" && (
              <ActionChip
                variant="accent"
                icon={CheckCircleIcon}
                onClick={handleQuickSettle}
                disabled={isUpdating}
              >
                {isUpdating ? "Memproses..." : "Lunaskan Tagihan"}
              </ActionChip>
            )}
            {data.status_reservasi !== "Batal" && (
              <ActionChip
                variant="red"
                onClick={handleCancelReservation}
                disabled={isUpdating}
              >
                Batalkan Reservasi
              </ActionChip>
            )}
          </>
        }
      />

      <BentoGrid>
        {/* RINGKASAN STATUS RESERVASI */}
        <Tile size="full" tone="primary">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[10px] md:text-[11px] font-bold uppercase tracking-wider text-papua-accent block">
                {data.id_kamar} • {nights} Malam
              </span>
              <h2 className="text-base sm:text-xl md:text-2xl font-extrabold text-white mt-0.5">
                {data.nama_tamu}
              </h2>
              <p className="text-[11px] md:text-xs text-white/80 mt-0.5">
                Check-in: {formatDate(data.tgl_checkin)} • Check-out:{" "}
                {formatDate(data.tgl_checkout)}
              </p>
            </div>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-[10px] md:text-xs font-extrabold uppercase tracking-wide border bg-white ${badgeBayar.textColor}`}
            >
              {badgeBayar.label}
            </span>
          </div>
        </Tile>

        {/* INFORMASI TAMU & JADWAL */}
        <Tile size="md">
          <TileHeader icon={UserIcon} title="Informasi Tamu & Jadwal" />
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1.5 border-b border-papua-primary/10">
              <span className="text-papua-primary/65">Nama Lengkap</span>
              <span className="font-bold">{data.nama_tamu}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-papua-primary/10">
              <span className="text-papua-primary/65">Jumlah Tamu</span>
              <span className="font-bold">
                {data.jumlah_tamu ? `${data.jumlah_tamu} Orang` : "-"}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-papua-primary/10">
              <span className="text-papua-primary/65">No. WhatsApp</span>
              <span className="font-bold">{data.no_hp || "-"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-papua-primary/10">
              <span className="text-papua-primary/65">Check-in</span>
              <span className="font-bold">
                {formatDate(data.tgl_checkin)}{" "}
                {data.jam_kedatangan && `(Jam: ${data.jam_kedatangan})`}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-papua-primary/10">
              <span className="text-papua-primary/65">Check-out</span>
              <span className="font-bold">{formatDate(data.tgl_checkout)}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-papua-primary/65">Durasi Menginap</span>
              <span className="font-extrabold text-papua-green-dark">{nights} Malam</span>
            </div>
            {data.catatan && (
              <div className="mt-2 pt-3 border-t border-dashed border-papua-primary/15">
                <span className="text-papua-primary/50 font-bold block uppercase text-[10px]">
                  Catatan Khusus
                </span>
                <p className="text-papua-primary mt-1">{data.catatan}</p>
              </div>
            )}
          </div>
        </Tile>

        {/* KAMAR & FASILITAS HOMESTAY */}
        <Tile size="md" tone="soft">
          <TileHeader icon={BoxIconLine} title="Kamar & Fasilitas Homestay" />
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1.5 border-b border-papua-primary/10">
              <span className="text-papua-primary/65">Tipe Kamar</span>
              <span className="font-bold">{data.id_kamar}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-papua-primary/10">
              <span className="text-papua-primary/65">Status Reservasi</span>
              <span className="font-bold">{data.status_reservasi || "Aktif"}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-papua-primary/65">Status Kebersihan</span>
              <span className="font-bold text-papua-green-dark">
                {data.status_kebersihan === "siap"
                  ? "🟢 Siap Huni"
                  : data.status_kebersihan === "dipakai"
                    ? "🔴 Sedang Dipakai"
                    : "🟡 Perlu Dibersihkan"}
              </span>
            </div>
            <div className="mt-3 pt-3 border-t border-dashed border-papua-primary/15">
              <span className="text-xs font-bold text-papua-primary block mb-2">
                Fasilitas Homestay ARUM:
              </span>
              <ul className="list-disc pl-4 text-xs text-papua-primary/75 space-y-1">
                <li>Makan 2x & Snack 2x (Yaswar Cafe)</li>
                <li>Bebas Akses Kostum Adat Papua</li>
                <li>Kunjungan Rumah Tradisional & Museum Rumsram</li>
              </ul>
            </div>
          </div>
        </Tile>

        {/* BANNER KEBIJAKAN PEMBAYARAN OTA */}
        {data.sumber_booking && data.sumber_booking !== "Langsung" && (
          <Tile size="full" tone="dark">
            <TileHeader
              icon={TimeIcon}
              title={`Pembayaran Difasilitasi oleh ${data.sumber_booking}`}
              subtitle="Kebijakan transfer bank & pencairan dana OTA"
            />
            <div className="space-y-2 text-xs text-white/85">
              <p className="text-base font-extrabold text-white">
                Tagihan reservasi {formatRupiah(total)}
              </p>
              {data.status_reservasi === "Selesai" || data.status_bayar === "Lunas" ? (
                <p className="font-bold text-emerald-300">
                  ✓ Pembayaran Lunas — Telah dicairkan ke rekening homestay saat selesai
                  check-out.
                </p>
              ) : (
                <p className="font-bold text-papua-accent">
                  Pembayaran tertunda – jatuh tempo pada saat selesai check-out (
                  {formatDate(data.tgl_checkout)})
                </p>
              )}
            </div>
          </Tile>
        )}

        {/* 3 UBIN RINGKASAN KEUANGAN */}
        <StatTile
          size="side"
          className="lg:col-span-2"
          label="Total Tagihan Sewa"
          value={formatRupiah(total)}
          icon={DollarLineIcon}
          hint={`${data.id_kamar} (${nights} Malam)`}
        />
        <StatTile
          size="side"
          className="lg:col-span-2"
          label="Pembayaran Masuk"
          value={formatRupiah(dp > 0 ? dp : data.status_bayar === "Lunas" ? total : 0)}
          icon={CheckCircleIcon}
          tone="greenSoft"
          hint={`Metode: ${
            data.metode_bayar ||
            (data.sumber_booking !== "Langsung"
              ? `Pembayaran oleh ${data.sumber_booking}`
              : "Transfer Bank")
          }`}
        />
        <StatTile
          size="side"
          label="Sisa Tagihan / Jatuh Tempo"
          value={
            data.status_bayar === "Lunas"
              ? "Rp 0 (Lunas)"
              : data.sumber_booking !== "Langsung"
                ? "Jatuh Tempo Check-out"
                : formatRupiah(sisa)
          }
          icon={TimeIcon}
          tone={
            data.status_bayar === "Lunas"
              ? "greenSoft"
              : sisa > 0
                ? "accentSoft"
                : "soft"
          }
          hint={
            data.status_bayar === "Lunas"
              ? "Semua tagihan telah diselesaikan"
              : data.sumber_booking !== "Langsung"
                ? `Pencairan via transfer bank pada ${formatDate(data.tgl_checkout)}`
                : "Harus dilunasi sebelum / saat check-in"
          }
        />
      </BentoGrid>
    </div>
  );
}
