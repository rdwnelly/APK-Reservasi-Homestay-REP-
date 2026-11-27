"use client";

import React from "react";
import { StatTile } from "@/components/ui/bento";
import {
  BoxIconLine,
  CalenderIcon,
  DollarLineIcon,
  TimeIcon,
} from "@/icons";

export interface KpiStats {
  totalReservasi: number;
  totalPendapatan: number;
  menungguPembayaran: number;
  kamarTerisiHariIni: number;
  totalKamar: number;
  checkInHariIni: number;
  checkOutHariIni: number;
  checkInBesok: number;
}

interface DashboardKpiCardsProps {
  stats: KpiStats;
  loading?: boolean;
}

export default function DashboardKpiCards({
  stats,
  loading = false,
}: DashboardKpiCardsProps) {
  const formatRupiah = (angka: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(angka);
  };

  const occupancyRate =
    stats.totalKamar > 0
      ? Math.round((stats.kamarTerisiHariIni / stats.totalKamar) * 100)
      : 0;

  return (
    <>
      <StatTile
        size="xs"
        label="Tingkat Okupansi"
        value={`${occupancyRate}%`}
        icon={BoxIconLine}
        tone={occupancyRate >= 70 ? "greenSoft" : "default"}
        loading={loading}
        hint={`${stats.kamarTerisiHariIni}/${stats.totalKamar} kamar • ${
          occupancyRate === 100
            ? "Penuh"
            : occupancyRate > 0
              ? "Tersedia kamar"
              : "Kosong"
        }`}
      />

      <StatTile
        size="xs"
        label="Operasional Hari Ini"
        value={`${stats.checkInHariIni} In / ${stats.checkOutHariIni} Out`}
        icon={CalenderIcon}
        tone="accentSoft"
        loading={loading}
        hint={`Check-in besok: ${stats.checkInBesok} tamu`}
      />

      <StatTile
        size="xs"
        label="Pemasukan Diterima"
        value={formatRupiah(stats.totalPendapatan)}
        icon={DollarLineIcon}
        tone="greenSoft"
        loading={loading}
        hint={`${stats.totalReservasi} reservasi aktif/lunas`}
      />

      <StatTile
        size="xs"
        label="Menunggu Pelunasan"
        value={formatRupiah(stats.menungguPembayaran)}
        icon={TimeIcon}
        tone={stats.menungguPembayaran > 0 ? "redSoft" : "soft"}
        loading={loading}
        hint={
          stats.menungguPembayaran > 0
            ? "Perlu tindak lanjut"
            : "Semua tagihan lunas"
        }
      />
    </>
  );
}
