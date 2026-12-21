import { Module } from "@medusajs/framework/utils";
import DynamicCampaignModuleService from "./service";

export const DYNAMIC_CAMPAIGN_MODULE = "dynamicCampaign";

export default Module(DYNAMIC_CAMPAIGN_MODULE, {
  service: DynamicCampaignModuleService,
});
