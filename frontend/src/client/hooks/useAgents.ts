import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";

export function useAgents() {
  return useQuery({
    queryKey: ["agents"],
    queryFn: async () => (await api.listAgents()).agents,
    retry: 1,
  });
}
