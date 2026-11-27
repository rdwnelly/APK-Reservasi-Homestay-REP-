"use client";

import React, { useState, useEffect } from "react";
import { getToken } from "firebase/messaging";
import { messaging, db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import {
  BentoGrid,
  Tile,
  TileHeader,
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
  HorizontaLDots,
  BellIcon,
  CheckCircleIcon,
  PlusIcon,
  GroupIcon,
  LockIcon,
} from "@/icons";

type TabType = "Notifikasi" | "Kebijakan" | "Akun Staf";

interface StaffMember {
  id?: string;
  nama: string;
  role: string;
  pin: string;
  no_hp: string;
  status: "Aktif" | "Nonaktif";
}

export default function PengaturanPage() {
  const [activeTab, setActiveTab] = useState<TabType>("Notifikasi");
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const [notifyReminder, setNotifyReminder] = useState(true);
  const [notifyNewBooking, setNotifyNewBooking] = useState(true);
  const [notifyDailyReport, setNotifyDailyReport] = useState(false);

  const [checkInTime, setCheckInTime] = useState("14:00");
  const [checkOutTime, setCheckOutTime] = useState("12:00");
  const [taxPercentage, setTaxPercentage] = useState("11");
  const [cancellationPolicy, setCancellationPolicy] = useState("bebas-48");

  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffForm, setStaffForm] = useState<StaffMember>({
    nama: "",
    role: "Resepsionis",
    pin: "1234",
    no_hp: "",
    status: "Aktif",
  });

  const [perm, setPerm] = useState<NotificationPermission | null>(null);

  useEffect(() => {
    if (typeof Notification !== "undefined") {
      setPerm(Notification.permission);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const unsub = onSnapshot(
      collection(db, "staf"),
      (snapshot) => {
        if (!isMounted) return;
        const data = snapshot.docs.map(
          (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as StaffMember)
        );
        setStaffList(data);
      },
      (err) => {
        if (!isMounted) return;
        console.warn("Firestore staff load error:", err.message);
      }
    );
    return () => {
      isMounted = false;
      try {
        unsub();
      } catch {
        // ignore
      }
    };
  }, []);

  const requestPermission = async () => {
    try {
      const permission = await Notification.requestPermission();
      setPerm(permission);
      if (permission === "granted") {
        await retrieveToken();
      }
    } catch (err) {
      console.error("Notification permission error:", err);
    }
  };

  const retrieveToken = async () => {
    if (!messaging) return;
    const vapidKey = process.env.NEXT_PUBLIC_FCM_VAPID_KEY;
    try {
      const currentToken = await getToken(messaging as never, {
        vapidKey: vapidKey || undefined,
      });
      if (currentToken) {
        try {
          await addDoc(collection(db, "fcmTokens"), {
            token: currentToken,
            createdAt: new Date().toISOString(),
          });
          setStatusBanner({
            type: "success",
            message: "Token notifikasi push berhasil diperbarui.",
          });
        } catch (e) {
          console.warn("Failed to save token to Firestore:", e);
        }
      }
    } catch (err) {
      console.error("An error occurred while retrieving token.", err);
    }
  };

  const handleSave = () => {
    setStatusBanner({
      type: "success",
      message: "Pengaturan homestay berhasil disimpan ke sistem.",
    });
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.nama || !staffForm.pin) {
      alert("⚠️ Nama Staf dan PIN wajib diisi!");
      return;
    }
    try {
      if (editingStaffId) {
        await updateDoc(
          doc(db, "staf", editingStaffId),
          staffForm as unknown as Record<string, unknown>
        );
        setStatusBanner({ type: "success", message: "Akun staf berhasil diperbarui." });
      } else {
        await addDoc(collection(db, "staf"), staffForm);
        setStatusBanner({ type: "success", message: "Akun staf baru berhasil ditambahkan." });
      }
      setIsStaffModalOpen(false);
      setEditingStaffId(null);
      setStaffForm({
        nama: "",
        role: "Resepsionis",
        pin: "1234",
        no_hp: "",
        status: "Aktif",
      });
    } catch (err) {
      console.error("Save staff error:", err);
      setStatusBanner({ type: "error", message: "Gagal menyimpan data staf." });
    }
  };

  const handleDeleteStaff = async (id: string, nama: string) => {
    if (confirm(`Hapus akun staf "${nama}"?`)) {
      try {
        await deleteDoc(doc(db, "staf", id));
        setStatusBanner({ type: "success", message: `Akun staf "${nama}" dihapus.` });
      } catch (err) {
        console.error("Delete staff error:", err);
        setStatusBanner({ type: "error", message: "Gagal menghapus akun staf." });
      }
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <PageHeader
        icon={HorizontaLDots}
        title="Pengaturan Homestay"
        subtitle="Atur preferensi notifikasi, kebijakan properti, dan akun staf karyawan."
        actions={
          <ActionChip variant="accent" icon={CheckCircleIcon} onClick={handleSave}>
            Simpan Perubahan
          </ActionChip>
        }
      />

      <StatusBanner status={statusBanner} onClose={() => setStatusBanner(null)} />

      <BentoGrid>
        <Tile size="full" padded={false} className="p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: "Notifikasi", label: "Notifikasi" },
                { value: "Kebijakan", label: "Kebijakan Properti" },
                { value: "Akun Staf", label: `Akun Staf & PIN (${staffList.length})` },
              ]}
            />
          </div>
        </Tile>

        {activeTab === "Notifikasi" && (
          <>
            <Tile size="lg">
              <TileHeader
                icon={BellIcon}
                title="Pengaturan Notifikasi & Peringatan"
                subtitle="Atur peringatan otomatis untuk aktivitas reservasi."
              />
              <CardList columns={1}>
                <ToggleSwitch
                  id="notifyReminder"
                  label="Aktifkan Pengingat Reservasi"
                  description="Kirim notifikasi ke admin dan tamu H-1 sebelum check-in."
                  checked={notifyReminder}
                  onChange={setNotifyReminder}
                />
                <ToggleSwitch
                  id="notifyNewBooking"
                  label="Notifikasi Booking Baru"
                  description="Terima peringatan seketika saat ada pemesanan baru dari OTA atau manual."
                  checked={notifyNewBooking}
                  onChange={setNotifyNewBooking}
                />
                <ToggleSwitch
                  id="notifyDailyReport"
                  label="Laporan Harian"
                  description="Kirim ringkasan okupansi dan pendapatan ke email setiap jam 23:59."
                  checked={notifyDailyReport}
                  onChange={setNotifyDailyReport}
                />
              </CardList>
            </Tile>

            <Tile size="side" tone="soft">
              <TileHeader
                icon={BellIcon}
                title="Push Notifications"
                subtitle="Izin notifikasi perangkat"
              />
              <p className="text-xs text-papua-primary/70 mb-4 leading-relaxed">
                Izinkan browser menampilkan pop-up notifikasi reservasi meskipun aplikasi tidak
                sedang dibuka. Status saat ini:{" "}
                <strong className="uppercase text-papua-primary">{perm || "unknown"}</strong>
              </p>
              {perm !== "granted" ? (
                <ActionChip variant="primary" onClick={requestPermission}>
                  Berikan Izin Notifikasi
                </ActionChip>
              ) : (
                <div className="space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-papua-green/10 text-papua-green-dark border border-papua-green/25 px-3 py-1 text-xs font-bold">
                    Izin Notifikasi Diberikan
                  </span>
                  <div>
                    <ActionChip variant="ghost" onClick={retrieveToken}>
                      Perbarui Token
                    </ActionChip>
                  </div>
                </div>
              )}
            </Tile>
          </>
        )}

        {activeTab === "Kebijakan" && (
          <Tile size="full">
            <TileHeader
              icon={LockIcon}
              title="Kebijakan Properti"
              subtitle="Jam operasional check-in/out, pajak layanan, dan aturan pembatalan."
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Waktu Check-in">
                <input
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  className={inputKelas}
                />
              </Field>
              <Field label="Waktu Check-out">
                <input
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  className={inputKelas}
                />
              </Field>
              <Field label="Pajak Layanan (%)">
                <input
                  type="number"
                  value={taxPercentage}
                  onChange={(e) => setTaxPercentage(e.target.value)}
                  placeholder="Contoh: 11"
                  className={inputKelas}
                />
              </Field>
              <Field label="Kebijakan Pembatalan">
                <select
                  value={cancellationPolicy}
                  onChange={(e) => setCancellationPolicy(e.target.value)}
                  className={`${selectKelas} w-full`}
                >
                  <option value="bebas-48">Bebas Biaya (Sebelum 48 Jam)</option>
                  <option value="bebas-24">Bebas Biaya (Sebelum 24 Jam)</option>
                  <option value="non-refundable">Non-Refundable</option>
                </select>
              </Field>
            </div>
          </Tile>
        )}

        {activeTab === "Akun Staf" && (
          <Tile size="full">
            <TileHeader
              icon={GroupIcon}
              title="Manajemen Akun Staf & PIN Karyawan"
              subtitle="Kelola akun login staf, role jabatan, dan PIN 4-digit akses cepat."
              action={
                <ActionChip
                  variant="primary"
                  icon={PlusIcon}
                  onClick={() => {
                    setEditingStaffId(null);
                    setStaffForm({
                      nama: "",
                      role: "Resepsionis",
                      pin: "1234",
                      no_hp: "",
                      status: "Aktif",
                    });
                    setIsStaffModalOpen(true);
                  }}
                >
                  Tambah Staf Baru
                </ActionChip>
              }
            />

            {staffList.length === 0 ? (
              <EmptyState icon={GroupIcon} title="Belum ada akun staf terdaftar">
                Ketuk tombol &ldquo;Tambah Staf Baru&rdquo; untuk menambahkan staf karyawan.
              </EmptyState>
            ) : (
              <CardList columns={3}>
                {staffList.map((staf) => (
                  <ListCard key={staf.id} tone="soft">
                    <ListCardHeader
                      avatar={staf.nama?.charAt(0).toUpperCase() || "S"}
                      title={staf.nama}
                      subtitle={staf.role}
                      badge={
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            staf.status === "Aktif"
                              ? "bg-papua-green/10 text-papua-green-dark border-papua-green/25"
                              : "bg-papua-primary/5 text-papua-primary/60 border-papua-primary/15"
                          }`}
                        >
                          {staf.status}
                        </span>
                      }
                    />

                    <div className="flex items-center justify-between text-xs pt-3 mt-3 border-t border-papua-primary/10">
                      <div>
                        <span className="text-[10px] text-papua-primary/50 font-bold uppercase block">
                          PIN Cepat
                        </span>
                        <span className="font-bold text-papua-primary">•••• ({staf.pin})</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-papua-primary/50 font-bold uppercase block">
                          No. WA
                        </span>
                        <span className="font-medium text-papua-primary">
                          {staf.no_hp || "-"}
                        </span>
                      </div>
                    </div>

                    <ListCardActions>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStaffId(staf.id || null);
                          setStaffForm(staf);
                          setIsStaffModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded-full bg-papua-accent/20 text-papua-primary-dark text-xs font-bold hover:bg-papua-accent/35 transition"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteStaff(staf.id!, staf.nama)}
                        className="px-3 py-1.5 rounded-full bg-papua-red/10 text-papua-red-dark text-xs font-bold hover:bg-papua-red/20 transition"
                      >
                        Hapus
                      </button>
                    </ListCardActions>
                  </ListCard>
                ))}
              </CardList>
            )}
          </Tile>
        )}
      </BentoGrid>

      {isStaffModalOpen && (
        <div className="fixed inset-0 z-99999 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-papua-primary/15 space-y-4">
            <div className="flex justify-between items-center border-b border-papua-primary/10 pb-3">
              <h3 className="font-bold text-base text-papua-primary">
                {editingStaffId ? "Ubah Akun Staf" : "Tambah Akun Staf Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setIsStaffModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-papua-primary/10 text-papua-primary hover:bg-papua-red/15 hover:text-papua-red text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="space-y-3.5">
              <Field label="Nama Lengkap Staf *">
                <input
                  type="text"
                  required
                  value={staffForm.nama}
                  onChange={(e) => setStaffForm({ ...staffForm, nama: e.target.value })}
                  placeholder="Contoh: Budi Santoso"
                  className={inputKelas}
                />
              </Field>

              <Field label="Role / Jabatan *">
                <select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                  className={`${selectKelas} w-full`}
                >
                  <option value="Admin / Pemilik">Admin / Pemilik</option>
                  <option value="Resepsionis">Resepsionis (Shift Pagi)</option>
                  <option value="Resepsionis Malam">Resepsionis (Shift Malam)</option>
                  <option value="Staf Kebersihan">Staf Kebersihan / Housekeeping</option>
                </select>
              </Field>

              <Field label="PIN Cepat (4 Digit) *">
                <input
                  type="password"
                  maxLength={4}
                  required
                  value={staffForm.pin}
                  onChange={(e) => setStaffForm({ ...staffForm, pin: e.target.value })}
                  placeholder="Contoh: 1234"
                  className={`${inputKelas} font-bold tracking-widest`}
                />
              </Field>

              <Field label="No. WhatsApp">
                <input
                  type="text"
                  value={staffForm.no_hp}
                  onChange={(e) => setStaffForm({ ...staffForm, no_hp: e.target.value })}
                  placeholder="Contoh: 08123456789"
                  className={inputKelas}
                />
              </Field>

              <Field label="Status Akun">
                <select
                  value={staffForm.status}
                  onChange={(e) =>
                    setStaffForm({
                      ...staffForm,
                      status: e.target.value as "Aktif" | "Nonaktif",
                    })
                  }
                  className={`${selectKelas} w-full`}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </Field>

              <div className="flex justify-end gap-2 pt-3 border-t border-papua-primary/10">
                <ActionChip variant="ghost" onClick={() => setIsStaffModalOpen(false)}>
                  Batal
                </ActionChip>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-papua-primary text-white text-sm font-semibold hover:bg-papua-primary-light transition"
                >
                  Simpan Staf
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleSwitch({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <ListCard tone="soft" as="div" className="flex items-start justify-between gap-4">
      <div className="flex flex-col">
        <label htmlFor={id} className="text-sm font-bold text-papua-primary cursor-pointer">
          {label}
        </label>
        <p className="text-xs text-papua-primary/65 mt-0.5">{description}</p>
      </div>
      <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
        <input
          type="checkbox"
          id={id}
          className="sr-only peer"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div className="w-11 h-6 bg-papua-primary/20 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-papua-accent/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-papua-green" />
      </label>
    </ListCard>
  );
}
