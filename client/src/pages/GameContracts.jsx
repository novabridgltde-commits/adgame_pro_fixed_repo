import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import {
  FileText,
  Download,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";

const DEMO_CONTRACTS = [
  {
    id: 1,
    game: "iPhone 15 à gagner",
    type: "QR Code Challenge",
    startDate: "2026-03-01",
    endDate: "2026-04-30",
    status: "active",
    lots: "1x iPhone 15, 5x Bon 100 DT",
    cities: "Tunis, Sfax",
  },
  {
    id: 2,
    game: "Bons d'achat 100 DT",
    type: "Lucky Draw",
    startDate: "2026-03-10",
    endDate: "2026-03-20",
    status: "ended",
    lots: "10x Bon 100 DT",
    cities: "Tunis",
  },
  {
    id: 3,
    game: "Réduction 20%",
    type: "QR Code",
    startDate: "2026-04-01",
    endDate: "2026-04-15",
    status: "pending",
    lots: "50x Réduction 20%",
    cities: "Tunis",
  },
];

const STATUS_CONFIG = {
  active: {
    label: "Actif",
    color: "text-emerald-700",
    bg: "bg-emerald-50 border-emerald-200",
    icon: CheckCircle2,
  },
  ended: {
    label: "Terminé",
    color: "text-slate-700",
    bg: "bg-slate-50 border-slate-200",
    icon: FileText,
  },
  pending: {
    label: "En attente",
    color: "text-amber-700",
    bg: "bg-amber-50 border-amber-200",
    icon: Clock,
  },
  rejected: {
    label: "Refusé",
    color: "text-red-700",
    bg: "bg-red-50 border-red-200",
    icon: AlertCircle,
  },
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("fr-FR");
}

function formatLots(lots) {
  if (Array.isArray(lots)) {
    return lots.map((lot) => `${lot.quantity ?? 1}x ${lot.name ?? "Lot"}`).join(", ") || "—";
  }
  return lots || "—";
}

function formatCities(cities) {
  if (Array.isArray(cities)) {
    return `${cities.length} ville(s)`;
  }
  return cities || "—";
}

export default function GameContracts() {
  const { data: games } = trpc.games.getMine.useQuery({ limit: 20 });
  const contracts = games?.items?.length ? games.items : DEMO_CONTRACTS;

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="h-6 w-6 text-purple-600" />
            Mes contrats & jeux
          </h1>
          <Badge variant="outline">{contracts.length} contrat(s)</Badge>
        </div>

        <div className="space-y-3">
          {contracts.map((contract, idx) => {
            const statusKey = STATUS_CONFIG[contract.status] ? contract.status : "pending";
            const cfg = STATUS_CONFIG[statusKey];
            const Icon = cfg.icon;

            return (
              <Card key={contract.id ?? idx} className={`border ${cfg.bg}`}>
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <Icon className={`h-5 w-5 mt-0.5 ${cfg.color} shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <h3 className="font-semibold">{contract.title ?? contract.game}</h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {contract.type ?? "—"} · {formatDate(contract.startDate ?? contract.createdAt)} → {formatDate(contract.endDate)}
                          </p>
                        </div>
                        <Badge className={`text-xs border ${cfg.color} ${cfg.bg} shrink-0`}>
                          {cfg.label}
                        </Badge>
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-500 dark:text-gray-400">
                        <div>
                          <span className="font-medium">Lots :</span> {formatLots(contract.lots)}
                        </div>
                        <div>
                          <span className="font-medium">Zones :</span> {formatCities(contract.cities)}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" type="button">
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" type="button">
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="bg-gray-50 dark:bg-gray-800/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-600 dark:text-gray-300">Conditions générales</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
            <p>• Tout jeu doit être validé avant diffusion, sous réserve de conformité des contenus.</p>
            <p>• Les lots annoncés doivent être réellement disponibles et remis aux gagnants dans les délais.</p>
            <p>• En cas de litige, la plateforme conserve les éléments de participation pour audit.</p>
            <p>• Le partenaire reste responsable de la véracité des informations publiées.</p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
