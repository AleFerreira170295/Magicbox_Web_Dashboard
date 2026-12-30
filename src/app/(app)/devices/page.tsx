import { CapabilityGuard } from "@/components/capability-guard";
import { DevicesTable } from "@/features/devices/devices-table";

export default function DevicesPage() {
  return (
    <CapabilityGuard anyOf={["ble_device:read", "ble-device:read"]} allowOwnedHome>
      <DevicesTable />
    </CapabilityGuard>
  );
}
