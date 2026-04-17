import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { trpc } from "../lib/trpc";
import { Share2, Facebook, MessageCircle, Twitter, Copy, Check, Gift } from "lucide-react";
import { toast } from "sonner";

export default function ShareModal({ isOpen, onClose, gameTitle, gainAmount, referralCode }) {
  const [copied, setCopied] = useState(false);
  const recordShare = trpc.referral.recordShare.useMutation();

  const shareUrl = `${window.location.origin}/r/${referralCode}`;
  const shareText = `J'ai gagné ${gainAmount} AdCoins sur AdGame Pro en jouant à ${gameTitle} ! Rejoins-moi avec mon code ${referralCode} pour gagner toi aussi : ${shareUrl}`;

  const handleShare = async (platform) => {
    recordShare.mutate({ platform });
    
    if (platform === "copy") {
      navigator.clipboard.writeText(shareText);
      setCopied(true);
      toast.success("Lien copié !");
      setTimeout(() => setCopied(false), 2000);
      return;
    }

    let url = "";
    switch (platform) {
      case "whatsapp":
        url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
        break;
      case "facebook":
        url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`;
        break;
      case "twitter":
        url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
        break;
    }

    if (url) window.open(url, "_blank");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md bg-gradient-to-b from-white to-blue-50 dark:from-gray-900 dark:to-blue-900/20">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl font-black text-blue-600 dark:text-blue-400">
            <Gift className="w-6 h-6" />
            Partagez votre victoire !
          </DialogTitle>
          <DialogDescription className="text-base font-medium">
            Invitez vos amis et gagnez encore plus d'AdCoins grâce à vos parrainages.
          </DialogDescription>
        </DialogHeader>

        <div className="py-6 space-y-6">
          <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border-2 border-dashed border-blue-200 dark:border-blue-800 text-center">
            <p className="text-sm text-muted-foreground mb-1">Votre code unique</p>
            <p className="text-3xl font-black tracking-widest text-blue-600 dark:text-blue-400">{referralCode}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button 
              variant="outline" 
              className="h-12 gap-2 border-green-200 hover:bg-green-50 dark:border-green-900 dark:hover:bg-green-900/20"
              onClick={() => handleShare("whatsapp")}
            >
              <MessageCircle className="w-5 h-5 text-green-500" />
              WhatsApp
            </Button>
            <Button 
              variant="outline" 
              className="h-12 gap-2 border-blue-200 hover:bg-blue-50 dark:border-blue-900 dark:hover:bg-blue-900/20"
              onClick={() => handleShare("facebook")}
            >
              <Facebook className="w-5 h-5 text-blue-600" />
              Facebook
            </Button>
            <Button 
              variant="outline" 
              className="h-12 gap-2 border-sky-200 hover:bg-sky-50 dark:border-sky-900 dark:hover:bg-sky-900/20"
              onClick={() => handleShare("twitter")}
            >
              <Twitter className="w-5 h-5 text-sky-400" />
              Twitter
            </Button>
            <Button 
              variant="outline" 
              className="h-12 gap-2"
              onClick={() => handleShare("copy")}
            >
              {copied ? <Check className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" />}
              {copied ? "Copié !" : "Copier"}
            </Button>
          </div>
        </div>

        <div className="flex justify-center">
          <Button variant="ghost" onClick={onClose} className="text-muted-foreground">
            Peut-être plus tard
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
