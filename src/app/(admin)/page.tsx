"use client";

import React, { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query } from "firebase/firestore";
import { useUserProfile } from "@/hooks/useUserProfile";
import DashboardKpiCards from "@/components/dashboard/DashboardKpiCards";
import RoomStatusMatrix, { ReservationItem } from "@/components/dashboard/RoomStatusMatrix";
import DailyOperationsHub from "@/components/dashboard/DailyOperationsHub";
import DashboardAnalytics from "@/components/dashboard/DashboardAnalytics";
import RecentOrdersGuest from "@/components/ecommerce/RecentOrdersGuest";
import {
  BentoGrid,
  Tile,
  PageHeader,
  ActionChip,
  LoadingTile,
} from "@/components/ui/bento";
import {
  PieChartIcon,
  PlusIcon,
  CalenderIcon,
  DollarLineIcon,
} from "@/icons";

export default function DashboardUtama() {
  const { profile } = useUserProfile();
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [stats, setStats] = useState({
    totalReservasi: 0,
    totalPendapatan: 0,
    menungguPembayaran: 0,
    kamarTerisiHariIni: 0,
    totalKamar: 3,
    checkInHariIni: 0,
    checkOutHariIni: 0,
    checkInBesok: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState<string>("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return "Selamat Pagi";
    if (hour >= 11 && hour < 15) return "Selamat Siang";
    if (hour >= 15 && hour < 18) return "Selamat Sore";
    return "Selamat Malam";
  };

  const getFormattedToday = () => {
    return new Date().toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  useEffect(() => {
    let isMounted = true;
    const q = query(collection(db, "reservasi"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!isMounted) return;

        let totalRes = 0;
        let totalPend = 0;
        let totalMenunggu = 0;
        let kamarTerisi = 0;
        let inHariIni = 0;
        let outHariIni = 0;
        let inBesok = 0;

        const rawList: ReservationItem[] = [];

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStr = today.toISOString().slice(0, 10);

        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        const tomorrowStr = tomorrow.toISOString().slice(0, 10);

        snapshot.forEach((docSnap) => {
          const data = { id: docSnap.id, ...docSnap.data() } as ReservationItem;
          rawList.push(data);

          const isBatal =
            data.status_reservasi === "Batal" ||
            data.status_bayar === "Batal" ||
            data.status_bayar?.toLowerCase().includes("batal");

          if (isBatal) return;

          totalRes += 1;
          const tagihan = Number(String(data.total_tagihan).replace(/[^0-9]/g, "")) || 0;

          if (data.status_bayar === "Lunas") {
            totalPend += tagihan;
          } else if (data.status_bayar === "DP" || data.status_bayar === "DP/Uang Muka") {
            const actualDp = (data as unknown as { nominal_dp?: string | number }).nominal_dp
              ? Number(
                  String((data as unknown as { nominal_dp?: string | number }).nominal_dp).replace(
                    /[^0-9]/g,
                    ""
                  )
                ) || tagihan / 2
              : tagihan / 2;
            totalPend += actualDp;
            totalMenunggu += Math.max(0, tagihan - actualDp);
          } else {
            totalMenunggu += tagihan;
          }

          if (data.tgl_checkin && data.tgl_checkout) {
            const checkIn = new Date(data.tgl_checkin);
            checkIn.setHours(0, 0, 0, 0);
            const checkOut = new Date(data.tgl_checkout);
            checkOut.setHours(0, 0, 0, 0);

            if (today >= checkIn && today < checkOut) {
              kamarTerisi += 1;
            }
            if (data.tgl_checkin.slice(0, 10) === todayStr) {
              inHariIni += 1;
            }
            if (data.tgl_checkout.slice(0, 10) === todayStr) {
              outHariIni += 1;
            }
            if (data.tgl_checkin.slice(0, 10) === tomorrowStr) {
              inBesok += 1;
            }
          }
        });

        setReservations(rawList);
        setStats({
          totalReservasi: totalRes,
          totalPendapatan: totalPend,
          menungguPembayaran: totalMenunggu,
          kamarTerisiHariIni: Math.min(kamarTerisi, 3),
          totalKamar: 3,
          checkInHariIni: inHariIni,
          checkOutHariIni: outHariIni,
          checkInBesok: inBesok,
        });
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
        // ignore unmount stream race
      }
    };
  }, []);

  const userName = profile?.firstName || "Staf Homestay";

  return (
    <div className="animate-in fade-in slide-in-from-bottom-3 duration-500 ease-out">
      <PageHeader
        icon={PieChartIcon}
        title={`${getGreeting()}, ${userName}!`}
        subtitle={`Ringkasan operasional Homestay ARUM • ${getFormattedToday()}${
          currentTime ? ` • ${currentTime} WIT` : ""
        }`}
        actions={
          <>
            <ActionChip href="/reservasi" variant="primary" icon={PlusIcon}>
              Reservasi Baru
            </ActionChip>
            <ActionChip href="/kalender" icon={CalenderIcon}>
              Kalender
            </ActionChip>
            <ActionChip href="/laporan" icon={DollarLineIcon}>
              Laporan
            </ActionChip>
          </>
        }
      />

      {isLoading ? (
        <BentoGrid>
          <LoadingTile size="full" text="Menghubungkan ke Cloud Homestay ARUM..." />
        </BentoGrid>
      ) : (
        <BentoGrid>
          {/* Ubin Hero Live Cloud */}
          <Tile size="side" tone="primary" className="flex flex-col justify-between !p-3 sm:!p-4 md:!p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] md:text-[11px] font-bold bg-white/15 text-white border border-white/20">
                <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-emerald-400 animate-pulse" />
                Cloud Live
              </span>
              <span className="text-[11px] md:text-xs font-bold text-papua-accent tabular-nums">
                {currentTime ? `${currentTime} WIT` : "Homestay ARUM"}
              </span>
            </div>
            <div className="mt-2 md:mt-4">
              <p className="text-[10px] md:text-xs uppercase tracking-wider text-white/70 font-bold">
                Rumah Etnik Papua
              </p>
              <p className="text-sm sm:text-base md:text-lg font-bold text-white leading-snug mt-0.5">
                {stats.kamarTerisiHariIni} dari {stats.totalKamar} kamar terisi hari ini
              </p>
            </div>
          </Tile>

          {/* 4 Ubin KPI */}
          <DashboardKpiCards stats={stats} />

          {/* Matriks Kamar & Pusat Operasional */}
          <RoomStatusMatrix reservations={reservations} />
          <DailyOperationsHub reservations={reservations} />

          {/* Analitik 6 Bulan & Saluran OTA */}
          <DashboardAnalytics reservations={reservations} />

          {/* Daftar Tamu Aktif & DP */}
          <RecentOrdersGuest reservations={reservations as never} />
        </BentoGrid>
      )}
    </div>
  );
}
