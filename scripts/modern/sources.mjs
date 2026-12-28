// Official sources behind every cost, subsidy and technique figure in the Modern Agriculture section.
// Each entry is re-checked every month by scripts/modern/check_sources.mjs (status + content hash).
export const SOURCES = {
  MIDH: {
    titleHi: 'MIDH संचालन दिशानिर्देश (अप्रैल 2025), अनुलग्नक V — लागत मानक', titleEn: 'MIDH Operational Guidelines (April 2025), Annexure V cost norms',
    org: 'कृषि एवं किसान कल्याण मंत्रालय / NHB', url: 'https://nhb.gov.in/writereaddata/MIDH_Guidelines.pdf', year: 2025
  },
  PDMC: {
    titleHi: 'प्रति बूंद अधिक फसल (PMKSY-PDMC) संचालन दिशानिर्देश 2023', titleEn: 'Per Drop More Crop Operational Guidelines 2023',
    org: 'कृषि एवं किसान कल्याण मंत्रालय', url: 'https://horticulture.bihar.gov.in/HORTMIS/PMKSY/Documents/Revised_PDMC_Operational_Guidelines2023.pdf', year: 2023
  },
  CACP_K: {
    titleHi: 'खरीफ 2026-27 MSP व उत्पादन लागत (A2+FL)', titleEn: 'Kharif 2026-27 MSP and cost of production (A2+FL)',
    org: 'PIB / CACP', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2260617', year: 2026
  },
  CACP_R: {
    titleHi: 'रबी 2027-28 MSP व उत्पादन लागत (A2+FL)', titleEn: 'Rabi 2027-28 MSP and cost of production (A2+FL)',
    org: 'PIB / CACP', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2316941', year: 2026
  },
  PMMSY: {
    titleHi: 'प्रधानमंत्री मत्स्य संपदा योजना — लाभार्थी घटक व इकाई लागत', titleEn: 'PMMSY beneficiary components and unit costs',
    org: 'मत्स्यपालन विभाग / PIB', url: 'https://static.pib.gov.in/WriteReadData/userfiles/PMMSY%20BookEnglish.pdf', year: 2020
  },
  DRONE: {
    titleHi: 'किसान ड्रोन — SMAM के तहत अनुदान', titleEn: 'Kisan drones — grants under SMAM',
    org: 'PIB', url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1791783', year: 2022
  },
  KUSUM: {
    titleHi: 'PM-KUSUM (सोलर पंप) योजना', titleEn: 'PM-KUSUM solar pump scheme',
    org: 'नवीन व नवीकरणीय ऊर्जा मंत्रालय', url: 'https://mnre.gov.in/en/pradhan-mantri-kisan-urja-suraksha-evam-utthaan-mahabhiyaan-pm-kusum/', year: 2025
  },
  GENOME: {
    titleHi: 'भारत की पहली जीनोम-संपादित धान किस्में (ICAR, मई 2025)', titleEn: "India's first genome-edited rice varieties (ICAR, May 2025)",
    org: 'PIB / ICAR', url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2126802', year: 2025
  }
};
