import DashboardLayout from "@/components/DashboardLayout";
import { PartnerQuickNav } from "@/components/PartnerQuickNav";
import { SocialMediaManager as SocialMediaManagerComponent } from "@/components/SocialMediaManager";
import { useAuth } from "@/_core/hooks/useAuth";

export default function SocialMediaManagerPage() {
  const { user } = useAuth();

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto dark:text-gray-100 space-y-6">
        <PartnerQuickNav />
        <div>
          <h1 className="text-2xl font-bold mb-2">Social Media Manager</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Gestion de la configuration sociale et des automatisations du partenaire.
          </p>
        </div>
        <SocialMediaManagerComponent partnerId={user?.id ?? 0} isActive={true} />
      </div>
    </DashboardLayout>
  );
}
