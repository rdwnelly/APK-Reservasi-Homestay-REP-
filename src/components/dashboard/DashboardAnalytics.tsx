"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import { ApexOptions } from "apexcharts";
import { ReservationItem } from "./RoomStatusMatrix";
import { Tile, TileHeader } from "@/components/ui/bento";
import { PieChartIcon } from "@/icons";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

interface DashboardAnalyticsProps {
  reservations: ReservationItem[];
}

export default function DashboardAnalytics({
  reservations,
}: DashboardAnalyticsProps) {
  const monthlyTrendData = useMemo(() => {
    const months: { key: string; label: string; revenue: number; bookings: number }[] = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const key = `${year}-${month}`;
      const label = d.toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
      months.push({ key, label, revenue: 0, bookings: 0 });
    }

    reservations.forEach((item) => {
      const isBatal =
        item.status_reservasi === "Batal" ||
        item.status_bayar === "Batal" ||
        item.status_bayar?.toLowerCase().includes("batal");

      if (isBatal || !item.tgl_checkin) return;

      const dateStr = item.tgl_checkin.slice(0, 7);
      const slot = months.find((m) => m.key === dateStr);
      if (slot) {
        slot.bookings += 1;
        const tagihan = Number(String(item.total_tagihan).replace(/[^0-9]/g, "")) || 0;
        if (item.status_bayar === "Lunas") {
          slot.revenue += tagihan;
        } else if (item.status_bayar === "DP") {
          slot.revenue += tagihan / 2;
        }
      }
    });

    return months;
  }, [reservations]);

  const channelDistribution = useMemo(() => {
    const channelMap: Record<string, number> = {
      "Langsung (WA)": 0,
      Traveloka: 0,
      "Booking.com": 0,
      "Tiket.com": 0,
      Agoda: 0,
      Airbnb: 0,
    };

    reservations.forEach((item) => {
      const isBatal =
        item.status_reservasi === "Batal" ||
        item.status_bayar === "Batal" ||
        item.status_bayar?.toLowerCase().includes("batal");

      if (isBatal) return;
      const src = (item.sumber_booking || "").toLowerCase();
      if (src.includes("traveloka")) channelMap["Traveloka"] += 1;
      else if (src.includes("booking")) channelMap["Booking.com"] += 1;
      else if (src.includes("tiket")) channelMap["Tiket.com"] += 1;
      else if (src.includes("agoda")) channelMap["Agoda"] += 1;
      else if (src.includes("airbnb")) channelMap["Airbnb"] += 1;
      else channelMap["Langsung (WA)"] += 1;
    });

    const labels = Object.keys(channelMap).filter((k) => channelMap[k] > 0);
    const series = labels.map((k) => channelMap[k]);

    if (series.length === 0) {
      return {
        labels: ["Langsung (WA)"],
        series: [1],
        isEmpty: true,
      };
    }

    return { labels, series, isEmpty: false };
  }, [reservations]);

  const trendOptions: ApexOptions = {
    chart: {
      type: "area",
      height: 260,
      toolbar: { show: false },
      fontFamily: "inherit",
    },
    colors: ["#4E342E", "#2E7D32"],
    dataLabels: { enabled: false },
    stroke: { curve: "smooth", width: 2.5 },
    fill: {
      type: "gradient",
      gradient: {
        shadeIntensity: 1,
        opacityFrom: 0.4,
        opacityTo: 0.05,
        stops: [20, 100],
      },
    },
    xaxis: {
      categories: monthlyTrendData.map((m) => m.label),
      labels: {
        style: { colors: "#6D4C42", fontSize: "11px", fontWeight: 600 },
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: [
      {
        title: { text: "Pendapatan (Rp)", style: { color: "#4E342E", fontSize: "11px" } },
        labels: {
          style: { colors: "#6D4C42", fontSize: "10px" },
          formatter: (val) => {
            if (val >= 1000000) return `${(val / 1000000).toFixed(1)} jt`;
            if (val >= 1000) return `${(val / 1000).toFixed(0)} rb`;
            return `${val}`;
          },
        },
      },
      {
        opposite: true,
        title: { text: "Reservasi", style: { color: "#2E7D32", fontSize: "11px" } },
        labels: {
          style: { colors: "#6D4C42", fontSize: "10px" },
          formatter: (val) => `${Math.round(val)}`,
        },
      },
    ],
    grid: {
      borderColor: "#EFEBEA",
      strokeDashArray: 3,
      yaxis: { lines: { show: true } },
    },
    tooltip: {
      y: [
        {
          formatter: (val) =>
            new Intl.NumberFormat("id-ID", {
              style: "currency",
              currency: "IDR",
              maximumFractionDigits: 0,
            }).format(val),
        },
        {
          formatter: (val) => `${val} Tamu`,
        },
      ],
    },
    legend: {
      position: "top",
      horizontalAlign: "right",
      fontSize: "12px",
      markers: { size: 6 },
    },
  };

  const trendSeries = [
    {
      name: "Pendapatan",
      data: monthlyTrendData.map((m) => m.revenue),
    },
    {
      name: "Total Reservasi",
      data: monthlyTrendData.map((m) => m.bookings),
    },
  ];

  const donutOptions: ApexOptions = {
    chart: {
      type: "donut",
      fontFamily: "inherit",
    },
    colors: ["#2E7D32", "#0ea5e9", "#4E342E", "#FBC02D", "#C62828", "#ec4899"],
    labels: channelDistribution.labels,
    dataLabels: { enabled: true },
    legend: {
      position: "bottom",
      fontSize: "11px",
      markers: { size: 6 },
    },
    plotOptions: {
      pie: {
        donut: {
          size: "68%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "Total Pesanan",
              fontSize: "12px",
              fontWeight: 600,
              formatter: () =>
                `${reservations.filter((r) => r.status_reservasi !== "Batal").length}`,
            },
          },
        },
      },
    },
  };

  return (
    <>
      <Tile size="lg" className="flex flex-col justify-between">
        <TileHeader
          icon={PieChartIcon}
          title="Tren Pendapatan & Volume Reservasi"
          subtitle="Perkembangan omset dan jumlah reservasi tamu 6 bulan terakhir."
        />
        <div className="w-full overflow-hidden">
          <ReactApexChart
            options={trendOptions}
            series={trendSeries}
            type="area"
            height={220}
          />
        </div>
      </Tile>

      <Tile size="side" className="flex flex-col justify-between">
        <TileHeader
          icon={PieChartIcon}
          title="Saluran Pemesanan (OTA)"
          subtitle="Komposisi asal pesanan tamu homestay."
        />
        <div className="mt-1 flex items-center justify-center flex-1">
          <div className="w-full max-w-[240px] md:max-w-[280px]">
            <ReactApexChart
              options={donutOptions}
              series={channelDistribution.series}
              type="donut"
              height={220}
            />
          </div>
        </div>
      </Tile>
    </>
  );
}
