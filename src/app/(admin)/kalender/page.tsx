"use client";

import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  collection,
  onSnapshot,
  query,
  addDoc,
  updateDoc,
  doc,
  getDocs,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { fetchIndonesianHolidays } from "@/utils/holidays";
import {
  checkAndUpdateReservationStatus,
  formatDate,
} from "@/utils/reservationUtils";
import { CalendarReservation, CalendarHoliday } from "@/components/calendar/Calendar";
import {
  BentoGrid,
  Tile,
  StatTile,
  PageHeader,
  ActionChip,
  Field,
  inputKelas,
  selectKelas,
  LoadingTile,
  StatusBanner,
} from "@/components/ui/bento";
import {
  CalenderIcon,
  PlusIcon,
  CheckCircleIcon,
  TimeIcon,
  AlertIcon,
} from "@/icons";

const Calendar = dynamic(() => import("@/components/calendar/Calendar"), {
  ssr: false,
  loading: () => (
    <div className="py-16 flex flex-col items-center justify-center gap-3 text-papua-primary/60 text-sm">
      <div className="w-9 h-9 border-4 border-papua-accent/30 border-t-papua-accent rounded-full animate-spin" />
      Memuat kalender interaktif Homestay ARUM...
    </div>
  ),
});

const ROOM_OPTIONS = [
  "Double Room with AC",
  "Double Room with Fan",
  "Single Room with Fan",
];

const OTA_OPTIONS = [
  "Langsung",
  "Traveloka",
  "Booking.com",
  "Tiket.com",
  "Agoda",
  "Airbnb",
];

export default function KalenderReservasiPage() {
  const [reservations, setReservations] = useState<CalendarReservation[]>([]);
  const [holidays, setHolidays] = useState<CalendarHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    nama_tamu: "",
    jumlah_tamu: "",
    no_hp: "",
    sumber_booking: "Langsung",
    id_kamar: "Double Room with AC",
    tgl_checkin: "",
    tgl_checkout: "",
    jam_kedatangan: "",
    kamar_siap: false,
    status_bayar: "Belum Bayar",
    total_tagihan: "",
    status_kebersihan: "siap",
    status_reservasi: "Aktif",
    catatan: "",
  });

  useEffect(() => {
    let isMounted = true;
    checkAndUpdateReservationStatus();

    const loadHolidays = async () => {
      try {
        const currentYear = new Date().getFullYear();
        const data = await fetchIndonesianHolidays(currentYear);
        if (isMounted) setHolidays(data);
      } catch (e) {
        console.warn("Failed to load holidays:", e);
      }
    };

    loadHolidays();

    const q = query(collection(db, "reservasi"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!isMounted) return;
        const resList = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as CalendarReservation[];
        setReservations(resList);
        setLoading(false);
      },
      (err) => {
        if (!isMounted) return;
        console.warn("Firestore error:", err);
        setError("Gagal memuat data reservasi.");
        setLoading(false);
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

  const calendarStats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let inHouseCount = 0;
    let upcomingCount = 0;

    reservations.forEach((r) => {
      if (r.status_reservasi === "Batal") return;
      const checkIn = new Date(r.tgl_checkin);
      checkIn.setHours(0, 0, 0, 0);
      const checkOut = new Date(r.tgl_checkout);
      checkOut.setHours(0, 0, 0, 0);

      if (today >= checkIn && today < checkOut) inHouseCount += 1;
      if (checkIn >= today) upcomingCount += 1;
    });

    return {
      total: reservations.filter((r) => r.status_reservasi !== "Batal").length,
      inHouseCount,
      upcomingCount,
      holidayCount: holidays.length,
    };
  }, [reservations, holidays]);

  const handleOpenAddWithDates = (startDate: string, endDate: string) => {
    setEditingId(null);
    let checkout = endDate;
    if (startDate === endDate) {
      const nextDay = new Date(startDate);
      nextDay.setDate(nextDay.getDate() + 1);
      checkout = nextDay.toISOString().slice(0, 10);
    }

    setFormData({
      nama_tamu: "",
      jumlah_tamu: "1",
      no_hp: "",
      sumber_booking: "Langsung",
      id_kamar: "Double Room with AC",
      tgl_checkin: startDate,
      tgl_checkout: checkout,
      jam_kedatangan: "14:00",
      kamar_siap: false,
      status_bayar: "Belum Bayar",
      total_tagihan: "",
      status_kebersihan: "siap",
      status_reservasi: "Aktif",
      catatan: "",
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (res: CalendarReservation) => {
    setEditingId(res.id);
    setFormData({
      nama_tamu: res.nama_tamu || "",
      jumlah_tamu: String(res.jumlah_tamu || "1"),
      no_hp: res.no_hp || "",
      sumber_booking: res.sumber_booking || "Langsung",
      id_kamar: res.id_kamar || "Double Room with AC",
      tgl_checkin: res.tgl_checkin || "",
      tgl_checkout: res.tgl_checkout || "",
      jam_kedatangan: res.jam_kedatangan || "",
      kamar_siap: false,
      status_bayar: res.status_bayar || "Belum Bayar",
      total_tagihan: res.total_tagihan || "",
      status_kebersihan: res.status_kebersihan || "siap",
      status_reservasi: res.status_reservasi || "Aktif",
      catatan: res.catatan || "",
    });
    setIsModalOpen(true);
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const target = e.target as HTMLInputElement;
    const value = target.type === "checkbox" ? target.checked : target.value;
    setFormData({ ...formData, [target.name]: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const newIn = new Date(formData.tgl_checkin);
      const newOut = new Date(formData.tgl_checkout);

      if (isNaN(newIn.getTime()) || isNaN(newOut.getTime())) {
        alert("⚠️ Tanggal check-in atau check-out tidak valid!");
        setIsSubmitting(false);
        return;
      }

      if (newOut <= newIn) {
        alert("⚠️ Tanggal check-out harus setelah tanggal check-in!");
        setIsSubmitting(false);
        return;
      }

      const qKamar = query(
        collection(db, "reservasi"),
        where("id_kamar", "==", formData.id_kamar)
      );
      const querySnapshot = await getDocs(qKamar);
      let isOverlap = false;
      let conflict: CalendarReservation | null = null;

      querySnapshot.forEach((docSnap) => {
        if (docSnap.id === editingId) return;
        const data = docSnap.data() as CalendarReservation;
        if (data.status_reservasi === "Batal" || data.status_reservasi === "Selesai") return;

        const oldIn = new Date(data.tgl_checkin);
        const oldOut = new Date(data.tgl_checkout);

        if (newIn < oldOut && newOut > oldIn) {
          isOverlap = true;
          conflict = data;
        }
      });

      if (isOverlap && conflict) {
        const c = conflict as CalendarReservation;
        alert(
          `🚫 JADWAL BENTROK!\n\nKamar "${formData.id_kamar}" sudah dipesan oleh ${c.nama_tamu} (${formatDate(c.tgl_checkin)} - ${formatDate(c.tgl_checkout)}).\nSilakan pilih kamar atau tanggal lain.`
        );
        setIsSubmitting(false);
        return;
      }

      if (editingId) {
        await updateDoc(doc(db, "reservasi", editingId), {
          ...formData,
          updated_at: new Date().toISOString(),
        } as Record<string, unknown>);
        alert("✅ Reservasi berhasil diperbarui.");
      } else {
        await addDoc(collection(db, "reservasi"), {
          ...formData,
          updated_at: new Date().toISOString(),
        });
        alert("✅ Reservasi baru berhasil dijadwalkan di kalender.");
      }

      setIsModalOpen(false);
    } catch (err) {
      console.error("Gagal simpan reservasi kalender:", err);
      alert("❌ Terjadi kesalahan sistem. Coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <PageHeader
        icon={CalenderIcon}
        title="Kalender Reservasi Interaktif"
        subtitle="Visualisasi jadwal okupansi kamar homestay dan hari libur nasional Indonesia."
        actions={
          <ActionChip
            variant="primary"
            icon={PlusIcon}
            onClick={() => {
              const todayStr = new Date().toISOString().slice(0, 10);
              const tomorrow = new Date();
              tomorrow.setDate(tomorrow.getDate() + 1);
              handleOpenAddWithDates(todayStr, tomorrow.toISOString().slice(0, 10));
            }}
          >
            Reservasi Cepat
          </ActionChip>
        }
      />

      {error && <StatusBanner status={{ type: "error", message: error }} />}

      <BentoGrid>
        <StatTile
          size="xs"
          label="Terjadwal di Kalender"
          value={calendarStats.total}
          icon={CalenderIcon}
          hint="Pemesanan aktif"
        />
        <StatTile
          size="xs"
          label="Kamar Terisi Hari Ini"
          value={`${calendarStats.inHouseCount} / 3`}
          icon={CheckCircleIcon}
          tone="greenSoft"
          hint="Kamar terisi"
        />
        <StatTile
          size="xs"
          label="Kedatangan Mendatang"
          value={calendarStats.upcomingCount}
          icon={TimeIcon}
          tone="accentSoft"
          hint="Tamu terjadwal"
        />
        <StatTile
          size="xs"
          label="Hari Libur Nasional"
          value={calendarStats.holidayCount}
          icon={AlertIcon}
          tone="redSoft"
          hint={`Tahun ${new Date().getFullYear()}`}
        />
        <Tile size="side" tone="primary" className="flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-papua-accent">
            Panduan Kalender
          </span>
          <p className="text-xs text-white/85 leading-relaxed mt-2">
            Klik atau seret tanggal kosong di kalender untuk menambah reservasi baru tanpa
            konflik double-booking.
          </p>
        </Tile>

        {loading ? (
          <LoadingTile size="full" text="Menyiapkan jadwal okupansi kamar & hari libur..." />
        ) : (
          <Tile size="full" padded={false} className="p-2 md:p-4">
            <Calendar
              reservations={reservations}
              holidays={holidays}
              onAddReservation={handleOpenAddWithDates}
              onEditReservation={handleOpenEdit}
            />
          </Tile>
        )}
      </BentoGrid>

      {isModalOpen && (
        <div className="fixed inset-0 z-99999 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-papua-primary/15 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="border-b border-papua-primary/10 bg-[#FAF7F2] py-4 px-6 flex justify-between items-center sticky top-0 z-10">
              <div>
                <h3 className="text-lg font-bold text-papua-primary">
                  {editingId ? "Ubah Reservasi Kalender" : "Pesan Kamar dari Kalender"}
                </h3>
                <p className="text-xs text-papua-primary/65 mt-0.5">
                  Jadwalkan tamu pada tanggal yang Anda pilih di kalender.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-papua-primary/10 text-papua-primary hover:bg-papua-red/15 hover:text-papua-red transition font-bold"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6 flex-1 custom-scrollbar">
              <form id="quick-calendar-form" onSubmit={handleSubmit} className="space-y-4">
                <Field label="Nama Tamu *">
                  <input
                    type="text"
                    name="nama_tamu"
                    required
                    value={formData.nama_tamu}
                    onChange={handleInputChange}
                    placeholder="Nama lengkap tamu"
                    className={inputKelas}
                  />
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="No. WhatsApp">
                    <input
                      type="text"
                      name="no_hp"
                      value={formData.no_hp}
                      onChange={handleInputChange}
                      placeholder="081234..."
                      className={inputKelas}
                    />
                  </Field>

                  <Field label="Pilihan Kamar *">
                    <select
                      name="id_kamar"
                      value={formData.id_kamar}
                      onChange={handleInputChange}
                      className={`${selectKelas} w-full`}
                    >
                      {ROOM_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-papua-primary/10">
                  <Field label="Tanggal Check-in *">
                    <input
                      type="date"
                      name="tgl_checkin"
                      required
                      value={formData.tgl_checkin}
                      onChange={handleInputChange}
                      className={inputKelas}
                    />
                  </Field>

                  <Field label="Tanggal Check-out *">
                    <input
                      type="date"
                      name="tgl_checkout"
                      required
                      value={formData.tgl_checkout}
                      onChange={handleInputChange}
                      className={inputKelas}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Field label="Saluran OTA">
                    <select
                      name="sumber_booking"
                      value={formData.sumber_booking}
                      onChange={handleInputChange}
                      className={`${selectKelas} w-full`}
                    >
                      {OTA_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Total Tagihan (Rp)">
                    <input
                      type="number"
                      name="total_tagihan"
                      value={formData.total_tagihan}
                      onChange={handleInputChange}
                      placeholder="1200000"
                      className={inputKelas}
                    />
                  </Field>

                  <Field label="Status Bayar">
                    <select
                      name="status_bayar"
                      value={formData.status_bayar}
                      onChange={handleInputChange}
                      className={`${selectKelas} w-full`}
                    >
                      <option value="Belum Bayar">Belum Bayar</option>
                      <option value="DP">DP</option>
                      <option value="Lunas">Lunas</option>
                    </select>
                  </Field>
                </div>
              </form>
            </div>

            <div className="border-t border-papua-primary/10 bg-[#FAF7F2] py-3.5 px-6 flex justify-end gap-2.5 shrink-0">
              <ActionChip variant="ghost" onClick={() => setIsModalOpen(false)}>
                Batal
              </ActionChip>
              <button
                type="submit"
                form="quick-calendar-form"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center rounded-full px-5 py-2 text-sm font-semibold text-white bg-papua-primary hover:bg-papua-primary-light disabled:opacity-50 transition"
              >
                {isSubmitting
                  ? "Menyimpan..."
                  : editingId
                    ? "Simpan Perubahan"
                    : "Simpan Reservasi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
