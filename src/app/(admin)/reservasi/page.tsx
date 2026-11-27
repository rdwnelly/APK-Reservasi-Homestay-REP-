"use client";

import React, { useState, useEffect, useMemo } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  getDocs,
  where,
  updateDoc,
} from "firebase/firestore";
import Link from "next/link";
import {
  checkAndUpdateReservationStatus,
  getStatusReservasiLabel,
  getStatusBayarBadge,
  formatDate,
  formatRupiah,
  parseNominal,
  calculatePaymentStatus,
  calculateSisaTagihan,
  isOtaChannel,
  ReservationData,
} from "@/utils/reservationUtils";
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
  selectKelas,
  EmptyState,
  StatusBanner,
  CardList,
  ListCard,
  ListCardHeader,
  ListCardActions,
} from "@/components/ui/bento";
import {
  BoxIconLine,
  PlusIcon,
  GroupIcon,
  CheckCircleIcon,
  TimeIcon,
  DollarLineIcon,
  ListIcon,
  DocsIcon,
} from "@/icons";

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

const PAYMENT_METHODS = [
  "Transfer Bank",
  "QRIS",
  "Tunai (Cash)",
  "Pembayaran oleh OTA",
  "OTA Pay at Hotel",
  "Kartu Debit/Kredit",
];

export default function ReservasiPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [reservasiList, setReservasiList] = useState<ReservationData[]>([]);
  const [reminderMessages, setReminderMessages] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState<
    "all" | "inhouse" | "upcoming" | "today_tomorrow" | "ota" | "unpaid" | "paid"
  >("all");
  const [selectedRoom, setSelectedRoom] = useState<string>("all");
  const [selectedChannel, setSelectedChannel] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<"upcoming_asc" | "date_desc">("upcoming_asc");

  const [formData, setFormData] = useState<ReservationData>({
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
    nominal_dp: "",
    sisa_tagihan: "",
    metode_bayar: "Transfer Bank",
    status_kebersihan: "siap",
    status_reservasi: "Aktif",
    catatan: "",
  });

  const getOtaBadge = (channel: string) => {
    const ch = (channel || "").toLowerCase();
    if (ch.includes("traveloka"))
      return { label: "Traveloka", color: "bg-sky-50 text-sky-700 border-sky-200" };
    if (ch.includes("booking"))
      return { label: "Booking.com", color: "bg-blue-50 text-blue-700 border-blue-200" };
    if (ch.includes("agoda"))
      return { label: "Agoda", color: "bg-rose-50 text-rose-700 border-rose-200" };
    if (ch.includes("airbnb"))
      return { label: "Airbnb", color: "bg-pink-50 text-pink-700 border-pink-200" };
    if (ch.includes("tiket"))
      return { label: "Tiket.com", color: "bg-amber-50 text-amber-800 border-amber-200" };
    return {
      label: "Langsung (WA)",
      color: "bg-papua-green/10 text-papua-green-dark border-papua-green/25",
    };
  };

  const getJumlahMalam = (inDate: string, outDate: string) => {
    if (!inDate || !outDate) return "-";
    const diff = new Date(outDate).getTime() - new Date(inDate).getTime();
    const days = diff / (1000 * 3600 * 24);
    return days > 0 ? `${Math.ceil(days)} Malam` : "-";
  };

  const getWaLink = (item: ReservationData) => {
    const phone = item.no_hp
      ? item.no_hp.replace(/[^0-9]/g, "").replace(/^0/, "62")
      : "";
    if (!phone) return "#";
    const isOta = isOtaChannel(item.sumber_booking);
    const sisa = calculateSisaTagihan(
      item.total_tagihan,
      item.nominal_dp || (item.status_bayar === "Lunas" ? item.total_tagihan : 0)
    );
    const statusNote = isOta
      ? ` (Pembayaran difasilitasi oleh ${item.sumber_booking})`
      : sisa > 0
        ? ` (Sisa tagihan: ${formatRupiah(sisa)})`
        : ` (Status: Lunas)`;

    const message = `Halo ${item.nama_tamu}, kami dari Homestay ARUM ingin mengonfirmasi reservasi Anda di kamar ${item.id_kamar} untuk tanggal ${formatDate(item.tgl_checkin)} s/d ${formatDate(item.tgl_checkout)}${statusNote}. Apakah ada yang dapat kami bantu?`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  const handleEditClick = (item: ReservationData) => {
    setEditingId(item.id || null);
    setFormData({
      ...item,
      nominal_dp:
        item.nominal_dp || (item.status_bayar === "Lunas" ? item.total_tagihan : ""),
      sisa_tagihan:
        item.sisa_tagihan ||
        (item.status_bayar === "Lunas" ? "0" : item.total_tagihan),
      metode_bayar:
        item.metode_bayar ||
        (isOtaChannel(item.sumber_booking)
          ? `Pembayaran oleh ${item.sumber_booking}`
          : "Transfer Bank"),
      status_kebersihan: item.status_kebersihan || "siap",
    });
    setIsModalOpen(true);
  };

  const handleAddNewClick = () => {
    setEditingId(null);
    setFormData({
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
      nominal_dp: "",
      sisa_tagihan: "",
      metode_bayar: "Transfer Bank",
      status_kebersihan: "siap",
      status_reservasi: "Aktif",
      catatan: "",
    });
    setIsModalOpen(true);
  };

  const handleQuickSettle = async (item: ReservationData) => {
    if (!item.id) return;
    const total = parseNominal(item.total_tagihan);
    const confirmSettle = window.confirm(
      `Konfirmasi pelunasan untuk ${item.nama_tamu}?\nTotal Tagihan: ${formatRupiah(total)}\n\nStatus akan diubah menjadi "Lunas" dan sisa tagihan menjadi Rp 0.`
    );
    if (!confirmSettle) return;

    try {
      await updateDoc(doc(db, "reservasi", item.id), {
        status_bayar: "Lunas",
        nominal_dp: total,
        sisa_tagihan: 0,
        updated_at: new Date().toISOString(),
      });
      alert(`✅ Pembayaran tamu ${item.nama_tamu} berhasil dilunasi.`);
    } catch (err) {
      console.error("Gagal melunasi reservasi:", err);
      alert("❌ Gagal memperbarui status pembayaran.");
    }
  };

  const handleCancelClick = async (item: ReservationData) => {
    if (!item.id) return;
    const confirmCancel = window.confirm(
      `⚠️ KONFIRMASI PEMBATALAN RESERVASI:\n\nApakah Anda yakin ingin membatalkan reservasi tamu "${item.nama_tamu}" (${item.id_kamar})?\n\n• Uang pemasukan dan piutang dari reservasi ini otomatis DIKURANGI / DIHAPUS dari laporan & dashboard.\n• Kamar akan berstatus kosong kembali.`
    );
    if (!confirmCancel) return;

    try {
      await updateDoc(doc(db, "reservasi", item.id), {
        status_reservasi: "Batal",
        status_bayar: "Batal",
        nominal_dp: 0,
        sisa_tagihan: 0,
        updated_at: new Date().toISOString(),
      });
      alert(
        `✅ Reservasi tamu ${item.nama_tamu} telah dibatalkan. Pemasukan otomatis berkurang.`
      );
    } catch (err) {
      console.error("Gagal membatalkan reservasi:", err);
      alert("❌ Gagal membatalkan reservasi.");
    }
  };

  const handleDeleteClick = async (item: ReservationData) => {
    if (!item.id) return;
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus reservasi tamu "${item.nama_tamu}" (${item.id_kamar})?`
    );
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "reservasi", item.id));
      alert("✅ Reservasi berhasil dihapus.");
    } catch (err) {
      console.error("Gagal menghapus data:", err);
      alert("❌ Gagal menghapus reservasi.");
    }
  };

  const sendCheckInReminders = (items: ReservationData[]) => {
    if (typeof window === "undefined" || typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;

    const now = new Date().getTime();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const notifiedIds = new Set<string>(
      JSON.parse(localStorage.getItem("checkInReminderIds") || "[]") || []
    );
    const newMessages: string[] = [];
    const newNotifiedIds = new Set(notifiedIds);

    items.forEach((item) => {
      if (!item.id || !item.tgl_checkin) return;
      const checkInTime = new Date(item.tgl_checkin).getTime();
      const diff = checkInTime - now;

      if (diff > 0 && diff <= oneDayMs && !notifiedIds.has(item.id)) {
        const arrivalText = item.jam_kedatangan ? ` pada jam ${item.jam_kedatangan}` : "";
        const message = `Pengingat: Tamu ${item.nama_tamu} akan check-in besok${arrivalText}.`;
        newMessages.push(message);
        newNotifiedIds.add(item.id);

        try {
          new Notification("Reminder Check-In Besok", {
            body: message,
            icon: "/favicon.ico",
          });
        } catch (error) {
          console.error("Notification error:", error);
        }
      }
    });

    if (newMessages.length > 0) {
      setReminderMessages((prev) => [...prev, ...newMessages]);
      localStorage.setItem(
        "checkInReminderIds",
        JSON.stringify(Array.from(newNotifiedIds))
      );
    }
  };

  useEffect(() => {
    checkAndUpdateReservationStatus();

    const q = query(collection(db, "reservasi"));
    let isMounted = true;

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!isMounted) return;
        let data = snapshot.docs.map(
          (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as ReservationData)
        );

        data = data.filter(
          (item) =>
            !item.status_reservasi ||
            item.status_reservasi === "Aktif" ||
            item.status_reservasi === "DP"
        );

        setReservasiList(data);
        sendCheckInReminders(data);
        setIsDataLoading(false);
      },
      (error) => {
        if (!isMounted) return;
        console.warn("Firestore onSnapshot error:", error.message);
        setIsDataLoading(false);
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

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const target = e.target as HTMLInputElement;
    const { name, value } = target;
    const updated = { ...formData, [name]: value };

    if (name === "sumber_booking") {
      if (value !== "Langsung") {
        updated.status_bayar = "Dibayar via OTA";
        updated.metode_bayar = `Pembayaran oleh ${value}`;
        updated.sisa_tagihan = "0";
      } else {
        const total = parseNominal(formData.total_tagihan);
        const dp = parseNominal(formData.nominal_dp);
        updated.status_bayar = calculatePaymentStatus(total, dp, "Langsung");
        updated.metode_bayar = "Transfer Bank";
      }
    }

    if (name === "total_tagihan" || name === "nominal_dp") {
      const total = parseNominal(name === "total_tagihan" ? value : formData.total_tagihan);
      const dp = parseNominal(name === "nominal_dp" ? value : formData.nominal_dp);

      if (isOtaChannel(formData.sumber_booking)) {
        updated.status_bayar = "Dibayar via OTA";
        updated.sisa_tagihan = "0";
      } else {
        updated.status_bayar = calculatePaymentStatus(total, dp, formData.sumber_booking);
        updated.sisa_tagihan = String(calculateSisaTagihan(total, dp));
      }
    }

    if (name === "status_bayar") {
      const total = parseNominal(formData.total_tagihan);
      if (value === "Lunas") {
        updated.nominal_dp = String(total);
        updated.sisa_tagihan = "0";
      } else if (value === "Belum Bayar") {
        updated.nominal_dp = "0";
        updated.sisa_tagihan = String(total);
      } else if (value === "Dibayar via OTA") {
        updated.sisa_tagihan = "0";
      }
    }

    setFormData(updated);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const newIn = new Date(formData.tgl_checkin);
      const newOut = new Date(formData.tgl_checkout);

      if (isNaN(newIn.getTime()) || isNaN(newOut.getTime())) {
        alert("⚠️ Tanggal check-in atau check-out tidak valid!");
        setIsLoading(false);
        return;
      }

      if (newOut <= newIn) {
        alert("⚠️ Tanggal check-out harus setelah tanggal check-in!");
        setIsLoading(false);
        return;
      }

      const qKamar = query(
        collection(db, "reservasi"),
        where("id_kamar", "==", formData.id_kamar)
      );
      const querySnapshot = await getDocs(qKamar);
      let isOverlap = false;
      let conflictingReservation: ReservationData | null = null;

      querySnapshot.forEach((docSnap) => {
        if (docSnap.id === editingId) return;
        const data = docSnap.data() as ReservationData;
        if (data.status_reservasi === "Batal" || data.status_reservasi === "Selesai") return;

        const oldIn = new Date(data.tgl_checkin);
        const oldOut = new Date(data.tgl_checkout);

        if (newIn < oldOut && newOut > oldIn) {
          isOverlap = true;
          conflictingReservation = data;
        }
      });

      if (isOverlap && conflictingReservation) {
        const conflict = conflictingReservation as ReservationData;
        const conflictInfo = `\n\nDetail Bentrok:\n• Tamu: ${conflict.nama_tamu}\n• Check-in: ${formatDate(
          conflict.tgl_checkin
        )}\n• Check-out: ${formatDate(conflict.tgl_checkout)}`;

        alert(
          `🚫 DOUBLE-BOOKING TERDETEKSI!\n\nKamar "${formData.id_kamar}" sudah dipesan oleh tamu lain pada rentang tanggal tersebut.${conflictInfo}\n\nSilakan pilih kamar atau tanggal lain.`
        );
        setIsLoading(false);
        return;
      }

      const total = parseNominal(formData.total_tagihan);
      const dp = parseNominal(formData.nominal_dp);
      const isOta = isOtaChannel(formData.sumber_booking);
      const sisa = isOta ? 0 : calculateSisaTagihan(total, dp);
      const statusBayar =
        formData.status_bayar ||
        (isOta ? "Dibayar via OTA" : calculatePaymentStatus(total, dp));

      const payload = {
        ...formData,
        status_bayar: statusBayar,
        nominal_dp: isOta ? total : dp,
        sisa_tagihan: sisa,
        metode_bayar:
          formData.metode_bayar ||
          (isOta ? `Pembayaran oleh ${formData.sumber_booking}` : "Transfer Bank"),
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        await updateDoc(doc(db, "reservasi", editingId), payload as Record<string, unknown>);
        alert("✅ Reservasi berhasil diperbarui.");
      } else {
        await addDoc(collection(db, "reservasi"), payload);
        alert("✅ Reservasi baru berhasil disimpan tanpa konflik.");
      }

      setIsModalOpen(false);
      setFormData({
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
        nominal_dp: "",
        sisa_tagihan: "",
        metode_bayar: "Transfer Bank",
        status_kebersihan: "siap",
        status_reservasi: "Aktif",
        catatan: "",
      });
    } catch (error) {
      console.error("Error menyimpan data:", error);
      alert("❌ Maaf, terjadi kesalahan pada sistem/jaringan. Coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateKebersihan = async (
    id: string | undefined,
    newStatus: "siap" | "dipakai" | "perlu_bersih"
  ) => {
    if (!id) return;
    try {
      await updateDoc(doc(db, "reservasi", id), {
        status_kebersihan: newStatus,
        updated_at: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Gagal update kebersihan:", err);
    }
  };

  const summaryKpis = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().slice(0, 10);

    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);

    let inHouse = 0;
    let todayTomorrow = 0;
    let unpaid = 0;
    let otaPending = 0;
    let totalRevenuePaid = 0;
    let totalPendingReceivable = 0;

    reservasiList.forEach((r) => {
      const isBatal =
        r.status_reservasi === "Batal" ||
        r.status_bayar === "Batal" ||
        r.status_bayar?.toLowerCase().includes("batal");

      if (isBatal) return;

      const checkIn = new Date(r.tgl_checkin);
      checkIn.setHours(0, 0, 0, 0);
      const checkOut = new Date(r.tgl_checkout);
      checkOut.setHours(0, 0, 0, 0);

      if (today >= checkIn && today < checkOut) inHouse += 1;

      const inStr = r.tgl_checkin?.slice(0, 10);
      if (inStr === todayStr || inStr === tomorrowStr) todayTomorrow += 1;

      const total = parseNominal(r.total_tagihan);
      const dp = parseNominal(r.nominal_dp);
      const isOta = isOtaChannel(r.sumber_booking);

      if (r.status_bayar === "Lunas") {
        totalRevenuePaid += total;
      } else if (isOta || r.status_bayar?.toLowerCase().includes("ota")) {
        otaPending += 1;
        totalPendingReceivable += total;
      } else if (r.status_bayar?.toLowerCase().includes("dp")) {
        const actualDp = dp > 0 ? dp : total * 0.5;
        totalRevenuePaid += actualDp;
        totalPendingReceivable += Math.max(0, total - actualDp);
        unpaid += 1;
      } else {
        totalPendingReceivable += total;
        unpaid += 1;
      }
    });

    return {
      total: reservasiList.length,
      inHouse,
      todayTomorrow,
      unpaid,
      otaPending,
      totalRevenuePaid,
      totalPendingReceivable,
    };
  }, [reservasiList]);

  const processedReservations = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().slice(0, 10);

    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);

    const filtered = reservasiList.filter((item) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const match =
          item.nama_tamu?.toLowerCase().includes(q) ||
          item.no_hp?.toLowerCase().includes(q) ||
          item.id_kamar?.toLowerCase().includes(q) ||
          item.sumber_booking?.toLowerCase().includes(q) ||
          item.id?.toLowerCase().includes(q) ||
          item.status_bayar?.toLowerCase().includes(q) ||
          item.catatan?.toLowerCase().includes(q);
        if (!match) return false;
      }

      if (selectedRoom !== "all" && item.id_kamar !== selectedRoom) return false;
      if (selectedChannel !== "all" && item.sumber_booking !== selectedChannel) return false;

      const checkIn = new Date(item.tgl_checkin);
      checkIn.setHours(0, 0, 0, 0);
      const checkOut = new Date(item.tgl_checkout);
      checkOut.setHours(0, 0, 0, 0);
      const inStr = item.tgl_checkin?.slice(0, 10);
      const isOta = isOtaChannel(item.sumber_booking);

      if (filterTab === "inhouse") return today >= checkIn && today < checkOut;
      if (filterTab === "upcoming") return checkIn >= today;
      if (filterTab === "today_tomorrow") return inStr === todayStr || inStr === tomorrowStr;
      if (filterTab === "ota") return isOta;
      if (filterTab === "unpaid") return item.status_bayar !== "Lunas" && !isOta;
      if (filterTab === "paid") return item.status_bayar === "Lunas";

      return true;
    });

    filtered.sort((a, b) => {
      const timeA = new Date(a.tgl_checkin).getTime();
      const timeB = new Date(b.tgl_checkin).getTime();
      return sortOrder === "upcoming_asc" ? timeA - timeB : timeB - timeA;
    });

    return filtered;
  }, [reservasiList, searchQuery, filterTab, selectedRoom, selectedChannel, sortOrder]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <PageHeader
        icon={BoxIconLine}
        title="Kelola Reservasi Tamu"
        subtitle="Status pemesanan, jadwal menginap, dan monitoring pelunasan pembayaran (Langsung & OTA)."
        actions={
          <ActionChip variant="primary" icon={PlusIcon} onClick={handleAddNewClick}>
            Tambah Reservasi Baru
          </ActionChip>
        }
      />

      {reminderMessages.length > 0 && (
        <StatusBanner
          status={{
            type: "info",
            message: reminderMessages.join(" • "),
          }}
          onClose={() => setReminderMessages([])}
        />
      )}

      <BentoGrid>
        {/* 4 UBIN KPI + 1 UBIN SAMPING PIUTANG */}
        <StatTile
          size="xs"
          label="Semua Aktif & DP"
          value={summaryKpis.total}
          icon={GroupIcon}
          hint="Tamu aktif"
          active={filterTab === "all"}
          onClick={() => setFilterTab("all")}
        />
        <StatTile
          size="xs"
          label="Sedang Menginap"
          value={summaryKpis.inHouse}
          icon={CheckCircleIcon}
          tone="greenSoft"
          hint="Kamar terisi"
          active={filterTab === "inhouse"}
          onClick={() => setFilterTab("inhouse")}
        />
        <StatTile
          size="xs"
          label="Pencairan OTA"
          value={summaryKpis.otaPending}
          icon={TimeIcon}
          tone="accentSoft"
          hint="Cair saat check-out"
          active={filterTab === "ota"}
          onClick={() => setFilterTab("ota")}
        />
        <StatTile
          size="xs"
          label="Pembayaran Diterima"
          value={formatRupiah(summaryKpis.totalRevenuePaid)}
          icon={DollarLineIcon}
          tone="greenSoft"
          hint="Kas masuk terkonfirmasi"
          active={filterTab === "paid"}
          onClick={() => setFilterTab("paid")}
        />
        <StatTile
          size="side"
          label="Menunggu Pelunasan"
          value={formatRupiah(summaryKpis.totalPendingReceivable)}
          icon={TimeIcon}
          tone={summaryKpis.unpaid > 0 ? "redSoft" : "soft"}
          hint={`${summaryKpis.unpaid} tamu direct perlu pelunasan`}
          active={filterTab === "unpaid"}
          onClick={() => setFilterTab("unpaid")}
        />

        {/* TOOLBAR FILTER & PENCARIAN */}
        <Tile size="full">
          <TileHeader
            icon={ListIcon}
            title="Filter & Pencarian Reservasi"
            subtitle="Saring berdasarkan status, tipe kamar, saluran OTA, atau urutkan tanggal."
          />

          <div className="mb-3">
            <Segmented
              value={filterTab}
              onChange={setFilterTab}
              options={[
                { value: "all", label: `Semua (${reservasiList.length})` },
                { value: "upcoming", label: "Mendatang" },
                { value: "inhouse", label: "Menginap" },
                { value: "today_tomorrow", label: "Hari Ini & Besok" },
                { value: "ota", label: `OTA (${summaryKpis.otaPending})` },
                { value: "unpaid", label: `Belum Lunas (${summaryKpis.unpaid})` },
                { value: "paid", label: "Lunas" },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-papua-primary/10">
            <input
              type="text"
              placeholder="Cari tamu, HP, #ID, kamar..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${inputKelas} !py-2.5 !text-xs`}
            />

            <select
              value={selectedRoom}
              onChange={(e) => setSelectedRoom(e.target.value)}
              className={`${selectKelas} w-full !text-xs`}
            >
              <option value="all">Semua Tipe Kamar</option>
              {ROOM_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className={`${selectKelas} w-full !text-xs`}
            >
              <option value="all">Semua Saluran (OTA)</option>
              {OTA_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as "upcoming_asc" | "date_desc")}
              className={`${selectKelas} w-full !text-xs`}
            >
              <option value="upcoming_asc">Urutkan: Mendatang Terdekat</option>
              <option value="date_desc">Urutkan: Tanggal Paling Akhir</option>
            </select>
          </div>
        </Tile>

        {/* DAFTAR KARTU & TABEL RESERVASI */}
        <Tile size="full">
          <TileHeader
            icon={GroupIcon}
            title={`Daftar Reservasi (${processedReservations.length})`}
            subtitle="Kelola status kebersihan kamar, pelunasan cepat, serta rincian tamu."
          />

          {isDataLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-papua-primary/60 text-sm">
              <div className="w-9 h-9 border-4 border-papua-accent/30 border-t-papua-accent rounded-full animate-spin" />
              Memuat data reservasi dari Cloud...
            </div>
          ) : processedReservations.length === 0 ? (
            <EmptyState icon={DocsIcon} title="Tidak ada data reservasi">
              Tidak ada data reservasi yang sesuai filter atau pencarian saat ini.
            </EmptyState>
          ) : (
            <>
              {/* DAFTAR KARTU MOBILE */}
              <CardList columns={1} className="lg:hidden">
                {processedReservations.map((item) => {
                  const ota = getOtaBadge(item.sumber_booking);
                  const waLink = getWaLink(item);
                  const isOta = isOtaChannel(item.sumber_booking);
                  const badgeBayar = getStatusBayarBadge(
                    item.status_bayar,
                    item.sumber_booking,
                    item.tgl_checkout
                  );
                  const total = parseNominal(item.total_tagihan);
                  const dp = parseNominal(item.nominal_dp);
                  const sisa = isOta
                    ? 0
                    : calculateSisaTagihan(
                        total,
                        dp > 0 ? dp : item.status_bayar === "Lunas" ? total : 0
                      );

                  return (
                    <ListCard key={item.id} tone="soft">
                      <ListCardHeader
                        avatar={item.nama_tamu?.charAt(0).toUpperCase() || "T"}
                        title={item.nama_tamu}
                        subtitle={`#${item.id?.slice(0, 6).toUpperCase()} • ${item.no_hp || "-"}`}
                        badge={
                          <span
                            className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${badgeBayar.badgeClass}`}
                          >
                            {badgeBayar.label}
                          </span>
                        }
                      />

                      <div className="grid grid-cols-2 gap-1.5 text-[11px] mt-2.5">
                        <div className="rounded-xl bg-white p-2 border border-papua-primary/10">
                          <p className="text-[9px] uppercase font-bold text-papua-primary/50">
                            Kamar
                          </p>
                          <p className="mt-0.5 font-bold text-papua-primary leading-tight break-words">
                            {item.id_kamar}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white p-2 border border-papua-primary/10">
                          <p className="text-[9px] uppercase font-bold text-papua-primary/50">
                            Sumber (OTA)
                          </p>
                          <p
                            className={`mt-0.5 font-bold inline-block text-[10px] px-2 py-0.5 rounded-full border ${ota.color}`}
                          >
                            {ota.label}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white p-2 border border-papua-primary/10">
                          <p className="text-[9px] uppercase font-bold text-papua-primary/50">
                            Jadwal Menginap
                          </p>
                          <p className="mt-0.5 font-semibold text-papua-primary text-[10.5px] leading-tight">
                            {formatDate(item.tgl_checkin)} – {formatDate(item.tgl_checkout)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white p-2 border border-papua-primary/10">
                          <p className="text-[9px] uppercase font-bold text-papua-primary/50">
                            Tagihan & Payout
                          </p>
                          <p className="mt-0.5 font-bold text-papua-primary tabular-nums">
                            {formatRupiah(total)}
                          </p>
                          {isOta ? (
                            <p className="text-[10px] font-bold text-blue-700 leading-tight">
                              Cair saat Check-out
                            </p>
                          ) : sisa > 0 ? (
                            <p className="text-[10px] font-bold text-papua-red-dark leading-tight tabular-nums">
                              Sisa: {formatRupiah(sisa)}
                            </p>
                          ) : (
                            <p className="text-[10px] font-bold text-papua-green-dark leading-tight">
                              Lunas (Rp 0)
                            </p>
                          )}
                        </div>
                      </div>

                      <ListCardActions>
                        <div className="flex items-center gap-1 flex-wrap">
                          {item.no_hp && (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full bg-papua-green hover:bg-papua-green-dark text-white px-2.5 py-1 text-[11px] font-bold transition-colors"
                            >
                              WA
                            </a>
                          )}

                          {item.status_bayar !== "Lunas" && (
                            <button
                              type="button"
                              onClick={() => handleQuickSettle(item)}
                              className="rounded-full bg-papua-green/10 px-2.5 py-1 text-[11px] font-bold text-papua-green-dark hover:bg-papua-green/20 border border-papua-green/25 transition"
                            >
                              ⚡ Lunaskan
                            </button>
                          )}

                          <Link
                            href={`/reservasi/${item.id}`}
                            className="rounded-full bg-white border border-papua-primary/15 px-2.5 py-1 text-[11px] font-bold text-papua-primary hover:bg-papua-primary/5 transition"
                          >
                            Detail
                          </Link>

                          <button
                            type="button"
                            className="rounded-full bg-papua-accent/20 px-2.5 py-1 text-[11px] font-bold text-papua-primary-dark hover:bg-papua-accent/30 transition"
                            onClick={() => handleEditClick(item)}
                          >
                            Ubah
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            className="rounded-full bg-papua-accent/15 px-2.5 py-1 text-[11px] font-bold text-papua-accent-dark hover:bg-papua-accent/25 transition"
                            onClick={() => handleCancelClick(item)}
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            className="rounded-full bg-papua-red/10 px-2.5 py-1 text-[11px] font-bold text-papua-red-dark hover:bg-papua-red/20 transition"
                            onClick={() => handleDeleteClick(item)}
                          >
                            Hapus
                          </button>
                        </div>
                      </ListCardActions>
                    </ListCard>
                  );
                })}
              </CardList>

              {/* TABEL DESKTOP */}
              <div className="hidden lg:block w-full overflow-x-auto custom-scrollbar">
                <table className="w-full text-left text-sm text-papua-primary/70 border-collapse">
                  <thead className="bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-papua-primary/70 font-bold border-y border-papua-primary/10">
                    <tr>
                      <th className="px-4 py-3.5 whitespace-nowrap">Tamu & Kontak</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Kamar & Housekeeping</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Jadwal Menginap</th>
                      <th className="px-4 py-3.5 whitespace-nowrap text-center">Durasi</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Rincian Pembayaran & OTA</th>
                      <th className="px-4 py-3.5 whitespace-nowrap text-center">Status</th>
                      <th className="px-4 py-3.5 whitespace-nowrap text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-papua-primary/10">
                    {processedReservations.map((item) => {
                      const ota = getOtaBadge(item.sumber_booking);
                      const waLink = getWaLink(item);
                      const isOta = isOtaChannel(item.sumber_booking);
                      const badgeBayar = getStatusBayarBadge(
                        item.status_bayar,
                        item.sumber_booking,
                        item.tgl_checkout
                      );
                      const total = parseNominal(item.total_tagihan);
                      const dp = parseNominal(item.nominal_dp);
                      const sisa = isOta
                        ? 0
                        : calculateSisaTagihan(
                            total,
                            dp > 0 ? dp : item.status_bayar === "Lunas" ? total : 0
                          );

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[#FAF7F2]/60 transition-colors"
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-papua-primary/10 text-papua-primary font-extrabold text-sm flex items-center justify-center shrink-0">
                                {item.nama_tamu?.charAt(0).toUpperCase() || "T"}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-papua-primary text-sm">
                                    {item.nama_tamu}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${ota.color}`}
                                  >
                                    {ota.label}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-papua-primary/60 mt-0.5">
                                  <span>{item.no_hp || "-"}</span>
                                  {item.jumlah_tamu && (
                                    <>
                                      <span>•</span>
                                      <span>{item.jumlah_tamu} Tamu</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="font-bold text-papua-primary text-sm">
                              {item.id_kamar}
                            </p>
                            <div className="flex items-center gap-1 mt-1">
                              <button
                                type="button"
                                className={`px-2 py-0.5 text-[10px] rounded-full transition ${
                                  item.status_kebersihan === "siap"
                                    ? "bg-papua-green/15 text-papua-green-dark font-bold"
                                    : "text-papua-primary/50 hover:bg-papua-primary/5"
                                }`}
                                onClick={() => handleUpdateKebersihan(item.id, "siap")}
                              >
                                🟢 Siap
                              </button>
                              <button
                                type="button"
                                className={`px-2 py-0.5 text-[10px] rounded-full transition ${
                                  item.status_kebersihan === "perlu_bersih"
                                    ? "bg-papua-accent/25 text-papua-primary-dark font-bold"
                                    : "text-papua-primary/50 hover:bg-papua-primary/5"
                                }`}
                                onClick={() =>
                                  handleUpdateKebersihan(item.id, "perlu_bersih")
                                }
                              >
                                🟡 Bersih
                              </button>
                              <button
                                type="button"
                                className={`px-2 py-0.5 text-[10px] rounded-full transition ${
                                  item.status_kebersihan === "dipakai"
                                    ? "bg-papua-red/15 text-papua-red-dark font-bold"
                                    : "text-papua-primary/50 hover:bg-papua-primary/5"
                                }`}
                                onClick={() => handleUpdateKebersihan(item.id, "dipakai")}
                              >
                                🔴 Pakai
                              </button>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                            <p className="font-bold text-papua-primary">
                              In: {formatDate(item.tgl_checkin)}
                            </p>
                            <p className="text-papua-primary/60 mt-0.5">
                              Out: {formatDate(item.tgl_checkout)}
                            </p>
                            {item.jam_kedatangan && (
                              <p className="text-blue-700 font-semibold text-[11px] mt-0.5">
                                ETA: {item.jam_kedatangan}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-papua-primary/5 text-papua-primary border border-papua-primary/15">
                              {getJumlahMalam(item.tgl_checkin, item.tgl_checkout)}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 whitespace-nowrap text-xs space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide border ${badgeBayar.badgeClass}`}
                              >
                                {badgeBayar.label}
                              </span>
                              <span className="text-[10px] text-papua-primary/50 font-medium">
                                ({item.metode_bayar || (isOta ? `Oleh ${item.sumber_booking}` : "Transfer Bank")})
                              </span>
                            </div>
                            <div className="font-bold text-papua-primary">
                              Tagihan: {formatRupiah(total)}
                            </div>
                            {isOta ? (
                              <div className="text-[11px] font-bold text-blue-700">
                                Jatuh tempo pencairan: Selesai Check-out
                              </div>
                            ) : sisa > 0 ? (
                              <div className="text-[11px] font-semibold text-papua-red-dark">
                                Sisa: {formatRupiah(sisa)} (DP: {formatRupiah(dp)})
                              </div>
                            ) : (
                              <div className="text-[11px] font-semibold text-papua-green-dark">
                                Terbayar Lunas
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold uppercase border ${
                                getStatusReservasiLabel(item.status_reservasi).color
                              }`}
                            >
                              {getStatusReservasiLabel(item.status_reservasi).label}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {item.status_bayar !== "Lunas" && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickSettle(item)}
                                  className="px-2.5 py-1.5 rounded-full bg-papua-green/10 text-papua-green-dark hover:bg-papua-green/20 font-bold text-xs border border-papua-green/25 transition"
                                >
                                  ⚡ Lunaskan
                                </button>
                              )}

                              {item.no_hp && (
                                <a
                                  href={waLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-full bg-papua-green text-white hover:bg-papua-green-dark text-xs font-bold transition"
                                >
                                  WA
                                </a>
                              )}

                              <Link
                                href={`/reservasi/${item.id}`}
                                className="rounded-full bg-white border border-papua-primary/15 px-3 py-1.5 text-xs font-bold text-papua-primary hover:bg-papua-primary/5 transition"
                              >
                                Detail
                              </Link>

                              <button
                                type="button"
                                className="rounded-full bg-papua-accent/20 px-3 py-1.5 text-xs font-bold text-papua-primary-dark hover:bg-papua-accent/35 transition"
                                onClick={() => handleEditClick(item)}
                              >
                                Ubah
                              </button>

                              <button
                                type="button"
                                className="rounded-full bg-papua-accent/15 px-2.5 py-1.5 text-xs font-bold text-papua-accent-dark hover:bg-papua-accent/25 transition"
                                onClick={() => handleCancelClick(item)}
                              >
                                Batal
                              </button>

                              <button
                                type="button"
                                className="rounded-full bg-papua-red/10 px-2.5 py-1.5 text-xs font-bold text-papua-red-dark hover:bg-papua-red/20 transition"
                                onClick={() => handleDeleteClick(item)}
                              >
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Tile>
      </BentoGrid>

      {/* MODAL FORMULIR RESERVASI (TAMBAH / UBAH) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-99999 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-white shadow-2xl border border-papua-primary/15 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="border-b border-papua-primary/10 bg-[#FAF7F2] py-4 px-6 flex justify-between items-center sticky top-0 z-10">
              <div>
                <h3 className="text-lg font-bold text-papua-primary">
                  {editingId ? "Ubah Data Reservasi" : "Formulir Reservasi Baru"}
                </h3>
                <p className="text-xs text-papua-primary/65 mt-0.5">
                  Lengkapi data pemesanan kamar & rincian pembayaran Homestay ARUM.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-papua-primary/10 text-papua-primary hover:bg-papua-red/15 hover:text-papua-red transition-colors text-base font-bold"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6 flex-1 custom-scrollbar">
              <form id="reservation-form" onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-papua-primary uppercase tracking-wider border-b border-papua-primary/10 pb-2">
                    1. Data Pribadi Tamu
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                    <Field label="No. WhatsApp / HP">
                      <input
                        type="text"
                        name="no_hp"
                        value={formData.no_hp}
                        onChange={handleInputChange}
                        placeholder="Contoh: 08123456789"
                        className={inputKelas}
                      />
                    </Field>
                    <Field label="Jumlah Tamu (Orang)">
                      <input
                        type="number"
                        name="jumlah_tamu"
                        value={formData.jumlah_tamu}
                        onChange={handleInputChange}
                        placeholder="Misal: 2"
                        min="1"
                        className={inputKelas}
                      />
                    </Field>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-papua-primary/10 pb-2">
                    <h4 className="text-xs font-bold text-papua-primary uppercase tracking-wider">
                      2. Jadwal Menginap & Kedatangan
                    </h4>
                    {formData.tgl_checkin && formData.tgl_checkout && (
                      <span className="text-xs font-bold text-papua-primary bg-papua-accent/20 px-2.5 py-0.5 rounded-full">
                        Durasi: {getJumlahMalam(formData.tgl_checkin, formData.tgl_checkout)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                    <Field label="Perkiraan Jam Tiba (ETA)">
                      <input
                        type="time"
                        name="jam_kedatangan"
                        value={formData.jam_kedatangan}
                        onChange={handleInputChange}
                        className={inputKelas}
                      />
                    </Field>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-papua-primary uppercase tracking-wider border-b border-papua-primary/10 pb-2">
                    3. Kamar & Saluran Pemesanan
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Pilih Kamar Homestay *">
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
                    <Field label="Sumber Pemesanan (OTA)">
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
                    <Field label="Catatan Khusus Tamu" className="sm:col-span-2">
                      <input
                        type="text"
                        name="catatan"
                        value={formData.catatan || ""}
                        onChange={handleInputChange}
                        placeholder="Contoh: Minta extra bed, tamu check-in larut malam..."
                        className={inputKelas}
                      />
                    </Field>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-papua-primary uppercase tracking-wider border-b border-papua-primary/10 pb-2">
                    4. Rincian Keuangan & Kebijakan Pembayaran
                  </h4>

                  {formData.sumber_booking && formData.sumber_booking !== "Langsung" && (
                    <div className="rounded-2xl border border-papua-accent/40 bg-papua-accent/15 p-4 text-xs text-papua-primary space-y-1">
                      <p className="font-bold">
                        Pembayaran Tamu Difasilitasi oleh {formData.sumber_booking}
                      </p>
                      <p className="opacity-80 leading-relaxed">
                        Sesuai kebijakan {formData.sumber_booking}, pembayaran tamu ditampung
                        oleh pihak OTA dan berstatus pembayaran tertunda.{" "}
                        <strong>
                          Pencairan dana akan jatuh tempo dan otomatis dilunasi saat tamu
                          selesai check-out
                        </strong>
                        .
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Field label="Total Tagihan (Rp) *">
                      <input
                        type="number"
                        name="total_tagihan"
                        required
                        value={formData.total_tagihan}
                        onChange={handleInputChange}
                        placeholder="Misal: 1200000"
                        className={`${inputKelas} font-bold`}
                      />
                    </Field>
                    <Field label="Pembayaran Masuk / DP (Rp)">
                      <input
                        type="number"
                        name="nominal_dp"
                        value={formData.nominal_dp || ""}
                        onChange={handleInputChange}
                        placeholder={
                          formData.sumber_booking !== "Langsung"
                            ? "Difasilitasi OTA"
                            : "Misal: 500000"
                        }
                        className={inputKelas}
                      />
                    </Field>
                    <Field label="Metode Pembayaran">
                      <select
                        name="metode_bayar"
                        value={
                          formData.metode_bayar ||
                          (formData.sumber_booking !== "Langsung"
                            ? `Pembayaran oleh ${formData.sumber_booking}`
                            : "Transfer Bank")
                        }
                        onChange={handleInputChange}
                        className={`${selectKelas} w-full`}
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div className="rounded-2xl border border-papua-primary/10 bg-[#FAF7F2] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-papua-primary/60 block mb-1">
                        Status Pembayaran
                      </span>
                      <select
                        name="status_bayar"
                        value={formData.status_bayar}
                        onChange={handleInputChange}
                        className={`${selectKelas} w-full !text-xs`}
                      >
                        <option value="Dibayar via OTA">
                          Dibayar via OTA (Cair saat Check-out)
                        </option>
                        <option value="Belum Bayar">Belum Bayar</option>
                        <option value="DP">DP (Uang Muka)</option>
                        <option value="Lunas">Lunas</option>
                        <option value="Batal">Batal</option>
                      </select>
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-papua-primary/60 block">
                        Status Pelunasan / Sisa
                      </span>
                      <span
                        className={`text-base font-extrabold block mt-0.5 ${
                          formData.sumber_booking !== "Langsung"
                            ? "text-blue-700"
                            : "text-papua-red-dark"
                        }`}
                      >
                        {formData.sumber_booking !== "Langsung"
                          ? "Jatuh Tempo Check-out"
                          : formatRupiah(
                              calculateSisaTagihan(
                                formData.total_tagihan,
                                formData.nominal_dp || 0
                              )
                            )}
                      </span>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            <div className="border-t border-papua-primary/10 bg-[#FAF7F2] py-3.5 px-6 flex justify-end gap-2.5 shrink-0">
              <ActionChip variant="ghost" onClick={() => setIsModalOpen(false)}>
                Batal
              </ActionChip>
              <button
                type="submit"
                form="reservation-form"
                disabled={isLoading}
                className="inline-flex items-center justify-center rounded-full px-5 py-2 text-sm font-semibold text-white bg-papua-primary hover:bg-papua-primary-light disabled:opacity-50 transition-colors"
              >
                {isLoading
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
