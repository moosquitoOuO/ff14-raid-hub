import { workshopTools } from "../data/workshop";
export function workshopForPhase(raidId: string, phaseId: string) {
  return workshopTools.find(tool => tool.guidePath === `/raid/${raidId}/${phaseId}/guide`);
}
