"use client";

import React, { useEffect, useMemo, useState } from "react";
import Chart from "react-apexcharts";
import { ApexOptions } from "apexcharts";
import { db } from "@/lib/firebase";
import { formatDate, getTutupBukuRange } from "@/utils/reservationUtils";
import { exportRiwayatTutupBukuPDF } from "@/utils/pdfExportUtils";
import { collection, onSnapshot, query } from "firebase/firestore";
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
  StatusBanner,
  CardList,
  ListCard,
  ListCardHeader,
} from "@/components/ui/bento";
import {
  DollarLineIcon,
  DownloadIcon,
  CalenderIcon,
  CheckCircleIcon,
  TimeIcon,
  AlertIcon,
  PieChartIcon,
  DocsIcon,
} from "@/icons";

interface ReservationData {
  id?: string;
  nama_tamu: string;
  no_hp: string;
  sumber_booking: string;
  id_kamar: string;
  tgl_checkin: string;
  tgl_checkout: string;
  status_bayar: string;
  status_reservasi?: string;
  nominal_dp?: string | number;
  total_tagihan: string;
}

const toCurrency = (value: number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
};

const getMonthYear = (dateStr: string) => {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "Unknown";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const monthYearToLabel = (monthYear: string) => {
  const [year, month] = monthYear.split("-");
  return `${year}-${month}`;
};

export default function LaporanPage() {
  const [reservasiList, setReservasiList] = useState<ReservationData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterMode, setFilterMode] = useState<"tutup_buku" | "bulanan" | "kustom">("tutup_buku");
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );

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

  useEffect(() => {
    let isMounted = true;
    const q = query(collection(db, "reservasi"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!isMounted) return;
        const data = snapshot.docs.map(
          (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as ReservationData)
        );
        setReservasiList(data);
        setLoading(false);
      },
      (err) => {
        if (!isMounted) return;
        console.warn("Failed to load reservation data:", err.message);
        setError("Gagal memuat data. Coba refresh.");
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

  const filteredList = useMemo(() => {
    return reservasiList.filter((item) => {
      const dateToCheck = item.tgl_checkout || item.tgl_checkin;
      if (!dateToCheck) return false;
      return dateToCheck >= startDate && dateToCheck <= endDate;
    });
  }, [reservasiList, startDate, endDate]);

  const pemasukanBulanan = useMemo(() => {
    const map: Record<string, number> = {};
    reservasiList.forEach((item) => {
      const isBatal =
        item.status_bayar?.toLowerCase() === "batal" || item.status_reservasi === "Batal";
      if (isBatal) return;

      if (item.status_bayar?.toLowerCase() === "lunas") {
        const monthYear = getMonthYear(item.tgl_checkin);
        const billed = Number(item.total_tagihan.replace(/[^0-9-]/g, "")) || 0;
        map[monthYear] = (map[monthYear] || 0) + billed;
      }
    });
    return map;
  }, [reservasiList]);

  const totals = useMemo(() => {
    return filteredList.reduce(
      (
        acc,
        item
      ): {
        lunas: number;
        dp: number;
        belumBayar: number;
        totalKeseluruhan: number;
        totalBatal: number;
        batalCount: number;
      } => {
        const billed = Number(item.total_tagihan.replace(/[^0-9-]/g, "")) || 0;
        const target = item.status_bayar?.toLowerCase() || "";
        const isBatal = target === "batal" || item.status_reservasi === "Batal";

        if (isBatal) {
          acc.totalBatal += billed;
          acc.batalCount += 1;
          return acc;
        }

        if (target === "lunas") {
          acc.lunas += billed;
          acc.totalKeseluruhan += billed;
        } else if (target === "dp" || target === "dp/uang muka") {
          const dpAmount = billed * 0.5;
          acc.dp += dpAmount;
          acc.belumBayar += billed - dpAmount;
          acc.totalKeseluruhan += billed;
        } else {
          acc.belumBayar += billed;
          acc.totalKeseluruhan += billed;
        }

        return acc;
      },
      {
        lunas: 0,
        dp: 0,
        belumBayar: 0,
        totalKeseluruhan: 0,
        totalBatal: 0,
        batalCount: 0,
      }
    );
  }, [filteredList]);

  const { kamarData, otaData } = useMemo(() => {
    const kData: Record<string, number> = {};
    const oData: Record<string, number> = {};
    filteredList.forEach((item) => {
      if (item.status_bayar?.toLowerCase() !== "batal" && item.status_reservasi !== "Batal") {
        const billed = Number(item.total_tagihan.replace(/[^0-9-]/g, "")) || 0;
        const kamar = item.id_kamar || "Lainnya";
        const ota = item.sumber_booking || "Lainnya";
        kData[kamar] = (kData[kamar] || 0) + billed;
        oData[ota] = (oData[ota] || 0) + billed;
      }
    });
    return { kamarData: kData, otaData: oData };
  }, [filteredList]);

  const chartOptions: ApexOptions = {
    chart: { type: "donut", toolbar: { show: false }, fontFamily: "inherit" },
    labels: ["Lunas", "DP", "Belum Bayar"],
    legend: { position: "bottom" },
    colors: ["#2E7D32", "#FBC02D", "#C62828"],
    dataLabels: {
      enabled: true,
      formatter: (value) => `${Math.round(Number(value))}%`,
    },
  };

  const chartSeries = [totals.lunas, totals.dp, totals.belumBayar];

  const kamarChartOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions: { bar: { borderRadius: 6, horizontal: true } },
    dataLabels: { enabled: false },
    xaxis: {
      categories: Object.keys(kamarData),
      labels: {
        formatter: (value) =>
          new Intl.NumberFormat("id-ID", { notation: "compact" }).format(Number(value)),
      },
    },
    colors: ["#4E342E"],
    tooltip: { y: { formatter: (val) => toCurrency(val) } },
  };
  const kamarChartSeries = [{ name: "Pemasukan", data: Object.values(kamarData) }];

  const otaChartOptions: ApexOptions = {
    chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions: { bar: { borderRadius: 6, horizontal: false, columnWidth: "45%" } },
    dataLabels: { enabled: false },
    xaxis: { categories: Object.keys(otaData) },
    yaxis: {
      labels: {
        formatter: (value) =>
          new Intl.NumberFormat("id-ID", { notation: "compact" }).format(Number(value)),
      },
    },
    colors: ["#2E7D32"],
    tooltip: { y: { formatter: (val) => toCurrency(val) } },
  };
  const otaChartSeries = [{ name: "Pemasukan", data: Object.values(otaData) }];

  const exportCsv = () => {
    const header = [
      "Nama Tamu",
      "No HP",
      "Sumber Booking",
      "Kamar",
      "Checkin",
      "Checkout",
      "Status",
      "Total Tagihan",
    ];
    const rows = filteredList.map((item) => [
      item.nama_tamu,
      item.no_hp,
      item.sumber_booking,
      item.id_kamar,
      item.tgl_checkin,
      item.tgl_checkout,
      item.status_bayar,
      Number(item.total_tagihan.replace(/[^0-9-]/g, "")) || 0,
    ]);
    const escapeCell = (value: string | number) => {
      const str = String(value).replace(/"/g, '""');
      return `"${str}"`;
    };
    const csvContent = [header, ...rows]
      .map((row) => row.map(escapeCell).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const fileLabel = selectedMonth ? `-${selectedMonth}` : "";
    link.href = url;
    link.setAttribute("download", `laporan-pemasukan${fileLabel}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <PageHeader
        icon={DollarLineIcon}
        title="Laporan Pemasukan & Tutup Buku"
        subtitle="Rekapitulasi keuangan, pemasukan, DP, dan piutang periode Tutup Buku (Tanggal 18 s/d 17)."
        actions={
          <>
            <ActionChip
              variant="red"
              icon={DownloadIcon}
              onClick={() => {
                const financialTotals = {
                  pemasukanLunas: totals.lunas,
                  totalDP: totals.dp,
                  piutangBelumBayar: totals.belumBayar,
                  totalCash: totals.lunas + totals.dp,
                  totalGuests: filteredList.length,
                };
                exportRiwayatTutupBukuPDF(filteredList, startDate, endDate, financialTotals);
              }}
            >
              Download PDF
            </ActionChip>
            <ActionChip variant="primary" icon={DownloadIcon} onClick={exportCsv}>
              Export CSV
            </ActionChip>
          </>
        }
      />

      {error && <StatusBanner status={{ type: "error", message: error }} />}

      {loading ? (
        <BentoGrid>
          <LoadingTile size="full" text="Memuat data laporan..." />
        </BentoGrid>
      ) : (
        <BentoGrid>
          {/* PANEL FILTER TUTUP BUKU */}
          <Tile size="full">
            <TileHeader
              icon={CalenderIcon}
              title="Filter Periode Tutup Buku"
              subtitle="Penyaringan otomatis dari Tanggal Mulai (18) sampai Tanggal Akhir (17)."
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
                {filteredList.length} Transaksi
              </span>
            </div>
          </Tile>

          {/* 4 UBIN KPI + 1 UBIN BATAL */}
          <StatTile
            size="xs"
            label="Total Lunas"
            value={toCurrency(totals.lunas)}
            icon={CheckCircleIcon}
            tone="greenSoft"
          />
          <StatTile
            size="xs"
            label="Total DP"
            value={toCurrency(totals.dp)}
            icon={TimeIcon}
            tone="accentSoft"
          />
          <StatTile
            size="xs"
            label="Belum Bayar"
            value={toCurrency(totals.belumBayar)}
            icon={AlertIcon}
            tone="redSoft"
          />
          <StatTile
            size="xs"
            label="Total Omset"
            value={toCurrency(totals.totalKeseluruhan)}
            icon={DollarLineIcon}
          />
          <StatTile
            size="side"
            label="Reservasi Dibatalkan"
            value={`${totals.batalCount} Transaksi`}
            icon={AlertIcon}
            tone="soft"
            hint={`Nilai batal: ${toCurrency(totals.totalBatal)} (tidak dihitung omset)`}
          />

          {/* GRAFIK TREN UTAMA */}
          <Tile size="full">
            <TileHeader
              icon={PieChartIcon}
              title="Grafik Tren Pemasukan (Lunas)"
              subtitle="Perbandingan total pemasukan lunas per bulan"
            />
            <div className="overflow-hidden">
              <Chart
                options={{
                  chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
                  plotOptions: { bar: { borderRadius: 6, horizontal: false, columnWidth: "40%" } },
                  dataLabels: { enabled: false },
                  xaxis: {
                    categories: Object.keys(pemasukanBulanan).map(monthYearToLabel),
                    axisBorder: { show: false },
                    axisTicks: { show: false },
                  },
                  yaxis: {
                    labels: {
                      formatter: (value: number) =>
                        new Intl.NumberFormat("id-ID", { notation: "compact" }).format(
                          Number(value)
                        ),
                    },
                  },
                  colors: ["#4E342E"],
                  grid: {
                    borderColor: "#EFEBEA",
                    strokeDashArray: 4,
                    yaxis: { lines: { show: true } },
                  },
                  tooltip: { y: { formatter: (val: number) => toCurrency(val) } },
                }}
                series={[{ name: "Lunas", data: Object.values(pemasukanBulanan) }]}
                type="bar"
                width="100%"
                height={300}
              />
            </div>
          </Tile>

          {/* TIGA GRAFIK KECIL */}
          <Tile size="side" className="lg:col-span-2">
            <TileHeader icon={PieChartIcon} title="Status Pembayaran" />
            <Chart
              options={chartOptions}
              series={chartSeries}
              type="donut"
              width="100%"
              height={260}
            />
          </Tile>

          <Tile size="side" className="lg:col-span-2">
            <TileHeader icon={PieChartIcon} title="Pemasukan per Kamar" />
            <Chart
              options={kamarChartOptions}
              series={kamarChartSeries}
              type="bar"
              width="100%"
              height={260}
            />
          </Tile>

          <Tile size="side">
            <TileHeader icon={PieChartIcon} title="Pemasukan per OTA" />
            <Chart
              options={otaChartOptions}
              series={otaChartSeries}
              type="bar"
              width="100%"
              height={260}
            />
          </Tile>

          {/* DETAIL TRANSAKSI */}
          <Tile size="full">
            <TileHeader
              icon={DocsIcon}
              title={`Detail Transaksi ${selectedMonth ? `Bulan ${selectedMonth}` : ""}`}
              subtitle="Daftar transaksi pada periode terpilih"
            />

            {filteredList.length === 0 ? (
              <EmptyState icon={DocsIcon} title="Tidak ada data transaksi">
                Tidak ada data transaksi yang ditemukan untuk periode ini.
              </EmptyState>
            ) : (
              <>
                <CardList columns={1} className="md:hidden">
                  {filteredList.map((item) => (
                    <ListCard key={item.id} tone="soft">
                      <ListCardHeader
                        avatar={item.nama_tamu?.charAt(0).toUpperCase() || "T"}
                        title={item.nama_tamu}
                        subtitle={`${item.id_kamar} • ${item.sumber_booking || "Langsung"}`}
                        badge={
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                              item.status_bayar?.toLowerCase() === "lunas"
                                ? "bg-papua-green/10 text-papua-green-dark border-papua-green/25"
                                : item.status_bayar?.toLowerCase().includes("dp")
                                  ? "bg-papua-accent/20 text-papua-primary-dark border-papua-accent/40"
                                  : "bg-papua-red/10 text-papua-red-dark border-papua-red/25"
                            }`}
                          >
                            {item.status_bayar}
                          </span>
                        }
                      />
                      <div className="flex items-center justify-between text-xs mt-2.5 pt-2.5 border-t border-papua-primary/10">
                        <span className="text-papua-primary/65">
                          {formatDate(item.tgl_checkin)} – {formatDate(item.tgl_checkout)}
                        </span>
                        <span className="font-extrabold text-papua-primary">
                          {toCurrency(Number(item.total_tagihan.replace(/[^0-9-]/g, "")) || 0)}
                        </span>
                      </div>
                    </ListCard>
                  ))}
                </CardList>

                <div className="hidden md:block w-full overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left text-sm text-papua-primary/70 border-collapse">
                    <thead className="bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-papua-primary/70 font-bold border-y border-papua-primary/10">
                      <tr>
                        <th className="px-4 py-3.5 whitespace-nowrap">Nama Tamu</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Kamar & OTA</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">Jadwal Menginap</th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-center">
                          Status Bayar
                        </th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-right">Tagihan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-papua-primary/10">
                      {filteredList.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-[#FAF7F2]/60 transition-colors"
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="font-bold text-papua-primary">{item.nama_tamu}</p>
                            <p className="text-xs text-papua-primary/60 mt-0.5">{item.no_hp}</p>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="font-medium text-papua-primary">{item.id_kamar}</p>
                            <p className="text-xs text-papua-primary/60 mt-0.5">
                              {item.sumber_booking}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                            <p className="font-medium text-papua-primary">
                              {formatDate(item.tgl_checkin)}
                            </p>
                            <p className="text-papua-primary/60 mt-0.5">
                              {formatDate(item.tgl_checkout)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide border ${
                                item.status_bayar?.toLowerCase() === "lunas"
                                  ? "bg-papua-green/10 text-papua-green-dark border-papua-green/25"
                                  : item.status_bayar?.toLowerCase().includes("dp")
                                    ? "bg-papua-accent/20 text-papua-primary-dark border-papua-accent/40"
                                    : "bg-papua-red/10 text-papua-red-dark border-papua-red/25"
                              }`}
                            >
                              {item.status_bayar}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <p className="font-bold text-papua-primary">
                              {toCurrency(
                                Number(item.total_tagihan.replace(/[^0-9-]/g, "")) || 0
                              )}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Tile>
        </BentoGrid>
      )}
    </div>
  );
}
