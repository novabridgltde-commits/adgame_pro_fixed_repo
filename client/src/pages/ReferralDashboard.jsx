import React, { useState } from "react";
import DashboardLayout from "../components/DashboardLayout";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Progress } from "../components/ui/progress";
import { trpc } from "../lib/trpc";
import { Gift, Users, Trophy, Copy, Check, Share2, Star, TrendingUp, History, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function ReferralDashboard() {
  const [copied, setCopied] = useState(false);
  const { data: stats, isLoading: loadingStats } = trpc.referral.getStats.useQuery();
  const { data: referrals, isLoading: loadingReferrals } = trpc.referral.listReferrals.useQuery();

  const referralCode = stats?.referralCode || "CHARGEMENT...";
  const shareUrl = `${window.location.origin}/r/${referralCode}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success("Lien de parrainage copié !");
    setTimeout(() => setCopied(false), 2000);
  };

  // Calcul des paliers
  const milestones = [
    { count: 1, reward: 10, label: "Premier pas" },
    { count: 5, reward: 50, label: "Petit groupe" },
    { count: 10, reward: 100, label: "Leader" },
    { count: 25, reward: 500, label: "Ambassadeur" },
  ];

  const currentCount = stats?.referralCount || 0;
  const nextMilestone = milestones.find(m => m.count > currentCount) || milestones[milestones.length - 1];
  const prevMilestoneCount = milestones.filter(m => m.count <= currentCount).pop()?.count || 0;
  const progress = Math.min(100, ((currentCount - prevMilestoneCount) / (nextMilestone.count - prevMilestoneCount)) * 100);

  return (
    <DashboardLayout title="🎁 Programme de Parrainage">
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-up">
        
        {/* Hero Section */}
        <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-none shadow-xl overflow-hidden relative">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <Gift className="w-48 h-48 rotate-12" />
          </div>
          <CardContent className="pt-8 pb-10 relative z-10">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="space-y-4 text-center md:text-left">
                <Badge className="bg-white/20 text-white border-none hover:bg-white/30">
                  {stats?.isAmbassador ? "🌟 AMBASSADEUR OFFICIEL" : "🎁 PROGRAMME DE PARRAINAGE"}
                </Badge>
                <h1 className="text-4xl font-black tracking-tight" style={{ fontFamily: "'Syne', sans-serif" }}>
                  Invitez vos amis,<br />Gagnez des AdCoins !
                </h1>
                <p className="text-blue-100 max-w-md">
                  Partagez votre code unique et recevez des bonus exclusifs pour chaque nouvel utilisateur inscrit.
                </p>
              </div>
              
              <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/20 w-full md:w-auto text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-blue-200 mb-2">Votre code unique</p>
                <div className="text-4xl font-black tracking-widest mb-4">{referralCode}</div>
                <Button 
                  onClick={copyToClipboard}
                  className="w-full bg-white text-blue-600 hover:bg-blue-50 font-bold rounded-xl"
                >
                  {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  {copied ? "Copié !" : "Copier le lien"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats & Progress */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <TrendingUp className="w-5 h-5 text-blue-500" />
                Progression des paliers
              </CardTitle>
              <CardDescription>
                Plus vous parrainez, plus les bonus sont importants !
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm font-bold">
                  <span>Prochain palier : {nextMilestone.label}</span>
                  <span className="text-blue-600">{currentCount} / {nextMilestone.count}</span>
                </div>
                <Progress value={progress} className="h-3 bg-blue-100 dark:bg-blue-900/20" />
                <p className="text-xs text-muted-foreground text-center">
                  Encore {nextMilestone.count - currentCount} parrainages pour gagner <strong>+{nextMilestone.reward} AdCoins</strong> bonus !
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
                {milestones.map((m, i) => (
                  <div key={i} className={`p-3 rounded-2xl border text-center space-y-1 ${currentCount >= m.count ? 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800' : 'bg-gray-50 border-gray-100 dark:bg-gray-800/50 dark:border-gray-800'}`}>
                    <div className={`mx-auto w-8 h-8 rounded-full flex items-center justify-center mb-1 ${currentCount >= m.count ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-400 dark:bg-gray-700'}`}>
                      {currentCount >= m.count ? <Check className="w-4 h-4" /> : <Star className="w-4 h-4" />}
                    </div>
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">{m.label}</p>
                    <p className={`text-sm font-black ${currentCount >= m.count ? 'text-blue-600' : 'text-gray-400'}`}>{m.count} amis</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Trophy className="w-5 h-5 text-yellow-500" />
                Vos Gains
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center p-4 bg-yellow-50 dark:bg-yellow-900/10 rounded-2xl border border-yellow-100 dark:border-yellow-900/30">
                <p className="text-4xl font-black text-yellow-600">{stats?.referralCoins || 0}</p>
                <p className="text-xs font-bold text-yellow-700/60 uppercase tracking-widest">AdCoins gagnés</p>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Users className="w-4 h-4" /> Amis inscrits
                  </span>
                  <span className="font-bold">{stats?.referralCount || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Star className="w-4 h-4" /> Statut
                  </span>
                  <Badge variant={stats?.isAmbassador ? "default" : "outline"} className={stats?.isAmbassador ? "bg-blue-500" : ""}>
                    {stats?.isAmbassador ? "Ambassadeur" : "Membre"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Referrals List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <History className="w-5 h-5 text-gray-500" />
              Mes Filleuls
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingReferrals ? (
              <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>
            ) : referrals?.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>Vous n'avez pas encore de filleuls. Commencez à partager !</p>
              </div>
            ) : (
              <div className="divide-y dark:divide-gray-800">
                {referrals?.map((ref, i) => (
                  <div key={i} className="py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 font-bold">
                        {ref.referred.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-sm">{ref.referred.name}</p>
                        <p className="text-xs text-muted-foreground">Inscrit le {new Date(ref.createdAt).toLocaleDateString("fr-FR")}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-green-600">+{ref.coinsAwarded} AdCoins</p>
                      {ref.milestone && <Badge variant="outline" className="text-[9px] h-4">{ref.milestone}</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </DashboardLayout>
  );
}
