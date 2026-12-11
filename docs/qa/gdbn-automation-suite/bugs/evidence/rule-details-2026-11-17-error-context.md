# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: features\06-manual-gdbn-single-wafer.feature.spec.js >> Manual GDBN / GDBN-Z — one wafer >> TC-GDBN-REG-025 - Verify that editing the rule from the Manual GDBN / GDBN-Z window saves it and refreshes the result
- Location: .features-gen\features\06-manual-gdbn-single-wafer.feature.spec.js:102:7

# Error details

```
Error: Rule Details text: × Rule Details Fields Details Rule Name Type Gross Filter Id Repeat Filter Id Minimum Die(s) for SFM Gross Filtering Minimum Die(s) for SFM Repeater Filtering Match Ratio Optimization Selection Match Ratio Target GDBN Percent Target GDBN Loss Target Initial SFM Gross Filtering Threshold Initial SFM Repeat Filtering Threshold Repeater Field Size (n*n) [Rows] Repeater Field Size (n*n) [Columns] Pass

expect(received).toBe(expected) // Object.is equality

Expected: "0.35"
Received: undefined
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - generic [ref=e5]:
      - link "Smiley face yieldWerx" [ref=e6] [cursor=pointer]:
        - /url: /
        - img "Smiley face" [ref=e7]
        - text: yieldWerx
      - list:  
      - generic:
        - generic:
          - list [ref=e8]:
            - listitem [ref=e9]:
              - link "Michael Justin " [ref=e10] [cursor=pointer]:
                - /url: "#"
                - generic [ref=e11]:
                  - img [ref=e12]
                  - generic [ref=e13]:
                    - text: Michael Justin
                    - generic [ref=e14]: 
              - text:   
          - list [ref=e15]:
            - listitem [ref=e16]:
              - link " Home" [ref=e17] [cursor=pointer]:
                - /url: /SPC/Index
                - generic [ref=e18]: 
                - text: Home
            - listitem [ref=e19]:
              - link " Manage Users" [ref=e20] [cursor=pointer]:
                - /url: /Account/UserModel
                - generic [ref=e21]: 
                - text: Manage Users
            - listitem [ref=e22]:
              - link "Admin Utilities" [ref=e23] [cursor=pointer]:
                - /url: "#"
                - text: Admin Utilities
    - list [ref=e28]:
      - listitem [ref=e29]:
        - link " Closed Loop Monitoring " [ref=e31] [cursor=pointer]:
          - /url: "#ClosedLoopMonitoring-report"
          - generic [ref=e32]: 
          - generic [ref=e33]:
            - text: Closed Loop Monitoring
            - generic [ref=e34]: 
        - list:
          - listitem [ref=e35]:
            - link " SPC " [ref=e36] [cursor=pointer]:
              - /url: "#menu-reports"
              - generic [ref=e37]: 
              - generic [ref=e38]:
                - text: SPC
                - generic [ref=e39]: 
            - list:
              - listitem [ref=e40]:
                - link " SPC Dashboard" [ref=e41] [cursor=pointer]:
                  - /url: /Dashboard/index?isSpc=True
                  - generic [ref=e42]: 
                  - text: SPC Dashboard
              - listitem [ref=e43]:
                - link " Realtime SPC" [ref=e44] [cursor=pointer]:
                  - /url: /Spc/index?isSpc=True
                  - generic [ref=e45]: 
                  - text: Realtime SPC
              - listitem [ref=e46]:
                - link " SPC Template" [ref=e47] [cursor=pointer]:
                  - /url: /
                  - generic [ref=e48]: 
                  - text: SPC Template
              - listitem [ref=e49]:
                - link " Failure Summary" [ref=e50] [cursor=pointer]:
                  - /url: /Reports/SPCFailuresSummaryReport
                  - generic [ref=e51]: 
                  - text: Failure Summary
              - listitem [ref=e52]:
                - link " MR2" [ref=e53] [cursor=pointer]:
                  - /url: /Reports/MR2
                  - generic [ref=e54]: 
                  - text: MR2
          - listitem [ref=e55]:
            - link " SBL/SYL " [ref=e56] [cursor=pointer]:
              - /url: "#SBYL-report"
              - generic [ref=e57]: 
              - generic [ref=e58]:
                - text: SBL/SYL
                - generic [ref=e59]: 
            - list:
              - listitem [ref=e60]:
                - link " SBL/SYL Dashboard" [ref=e61] [cursor=pointer]:
                  - /url: /Dashboard/IndexSbyl?isSpc=False
                  - generic [ref=e62]: 
                  - text: SBL/SYL Dashboard
              - listitem [ref=e63]:
                - link " Realtime SBL/SYL" [ref=e64] [cursor=pointer]:
                  - /url: /sbyl/RealTimeSpc?isSpc=False
                  - generic [ref=e65]: 
                  - text: Realtime SBL/SYL
              - listitem [ref=e66]:
                - link " SBL/SYL Rules" [ref=e67] [cursor=pointer]:
                  - /url: /SBYL/index
                  - generic [ref=e68]: 
                  - text: SBL/SYL Rules
              - listitem [ref=e69]:
                - link " SBL/SYL Template" [ref=e70] [cursor=pointer]:
                  - /url: /Spc/SBLSYLTemplateReport
                  - generic [ref=e71]: 
                  - text: SBL/SYL Template
      - listitem [ref=e72]:
        - link " Quality & PAT " [ref=e74] [cursor=pointer]:
          - /url: "#QualityPAT-report"
          - generic [ref=e75]: 
          - generic [ref=e76]:
            - text: Quality & PAT
            - generic [ref=e77]: 
        - list:
          - listitem [ref=e78]:
            - link " PAT " [ref=e79] [cursor=pointer]:
              - /url: "#PAT-report"
              - generic [ref=e80]: 
              - generic [ref=e81]:
                - text: PAT
                - generic [ref=e82]: 
            - list:
              - listitem [ref=e83]:
                - link " PAT Dashboard" [ref=e84] [cursor=pointer]:
                  - /url: /PATDashboard/Index
                  - generic [ref=e85]: 
                  - text: PAT Dashboard
              - listitem [ref=e86]:
                - link " PAT Radial Zones" [ref=e87] [cursor=pointer]:
                  - /url: /PAT/PATRadialZones
                  - generic [ref=e88]: 
                  - text: PAT Radial Zones
              - listitem [ref=e89]:
                - link " PAT Rules" [ref=e90] [cursor=pointer]:
                  - /url: /Rules/index
                  - generic [ref=e91]: 
                  - text: PAT Rules
              - listitem [ref=e92]:
                - link " PAT Policies" [ref=e93] [cursor=pointer]:
                  - /url: /Policies/Index
                  - generic [ref=e94]: 
                  - text: PAT Policies
              - listitem [ref=e95]:
                - link " Manual PAT" [ref=e96] [cursor=pointer]:
                  - /url: /PAT/ManualPatSelectionNew?Type=2
                  - generic [ref=e97]: 
                  - text: Manual PAT
              - listitem [ref=e98]:
                - link " Automate Business Rules" [ref=e99] [cursor=pointer]:
                  - /url: /AutomateBusinessRules/Index?IsGDBN=False
                  - generic [ref=e100]: 
                  - text: Automate Business Rules
          - listitem [ref=e101]:
            - link " MVPAT " [ref=e102] [cursor=pointer]:
              - /url: "#MVPAT-report"
              - generic [ref=e103]: 
              - generic [ref=e104]:
                - text: MVPAT
                - generic [ref=e105]: 
            - list:
              - listitem [ref=e106]:
                - link " MVPAT Dashboard" [ref=e107] [cursor=pointer]:
                  - /url: /mvpat/dashboard
                  - generic [ref=e108]: 
                  - text: MVPAT Dashboard
              - listitem [ref=e109]:
                - link " MVPAT Rules" [ref=e110] [cursor=pointer]:
                  - /url: /mvpat/rules
                  - generic [ref=e111]: 
                  - text: MVPAT Rules
              - listitem [ref=e112]:
                - link " MVPAT Policies" [ref=e113] [cursor=pointer]:
                  - /url: /mvpat/policies
                  - generic [ref=e114]: 
                  - text: MVPAT Policies
              - listitem [ref=e115]:
                - link " Manual MVPAT" [ref=e116] [cursor=pointer]:
                  - /url: /mvpat/ManualMVPATSelection
                  - generic [ref=e117]: 
                  - text: Manual MVPAT
              - listitem [ref=e118]:
                - link " Automate MVPAT Policies" [ref=e119] [cursor=pointer]:
                  - /url: /mvpat/automatepolicies
                  - generic [ref=e120]: 
                  - text: Automate MVPAT Policies
      - listitem [ref=e121]:
        - link " GDBN / GDBN-Z " [ref=e123] [cursor=pointer]:
          - /url: "#GDBN-report"
          - generic [ref=e124]: 
          - generic [ref=e125]:
            - text: GDBN / GDBN-Z
            - generic [ref=e126]: 
        - list [ref=e127]:
          - listitem [ref=e128]:
            - link " GDBN Dashboard" [ref=e129] [cursor=pointer]:
              - /url: /GDBNDashboard/Index
              - generic [ref=e130]: 
              - text: GDBN Dashboard
          - listitem [ref=e131]:
            - link " GDBN-Z Dashboard" [ref=e132] [cursor=pointer]:
              - /url: /GDBNZDashboard/Index
              - generic [ref=e133]: 
              - text: GDBN-Z Dashboard
          - listitem [ref=e134]:
            - link " GDBN / GDBN-Z Bin Colors" [ref=e135] [cursor=pointer]:
              - /url: /GDBN/UpdateBinColors
              - generic [ref=e136]: 
              - text: GDBN / GDBN-Z Bin Colors
          - listitem [ref=e137]:
            - link " GDBN Filters" [ref=e138] [cursor=pointer]:
              - /url: /GDBN/AddFilters
              - generic [ref=e139]: 
              - text: GDBN Filters
          - listitem [ref=e140]:
            - link " GDBN / GDBN-Z Rules" [ref=e141] [cursor=pointer]:
              - /url: /GDBNRules/index
              - generic [ref=e142]: 
              - text: GDBN / GDBN-Z Rules
          - listitem [ref=e143]:
            - link " GDBN / GDBN-Z Policies" [ref=e144] [cursor=pointer]:
              - /url: /Policies/IndexG
              - generic [ref=e145]: 
              - text: GDBN / GDBN-Z Policies
          - listitem [ref=e146]:
            - link " Manual GDBN / GDBN-Z" [ref=e147] [cursor=pointer]:
              - /url: /GDBN/ManualGDBNSelection?Type=1
              - generic [ref=e148]: 
              - text: Manual GDBN / GDBN-Z
          - listitem [ref=e149]:
            - link " Automate Business Rules" [ref=e150] [cursor=pointer]:
              - /url: /AutomateBusinessRules/GDBNAutomate
              - generic [ref=e151]: 
              - text: Automate Business Rules
      - listitem [ref=e152]:
        - link " Assembly Map " [ref=e154] [cursor=pointer]:
          - /url: "#AssemblyMap-report"
          - generic [ref=e155]: 
          - generic [ref=e156]:
            - text: Assembly Map
            - generic [ref=e157]: 
        - list:
          - listitem [ref=e158]:
            - link " Assembly Map Policies" [ref=e159] [cursor=pointer]:
              - /url: /AssemblyMap/index
              - generic [ref=e160]: 
              - text: Assembly Map Policies
          - listitem [ref=e161]:
            - link " Manual AMG Policy Execution" [ref=e162] [cursor=pointer]:
              - /url: /assemblymap/ManualAMGPolicySelection
              - generic [ref=e163]: 
              - text: Manual AMG Policy Execution
          - listitem [ref=e164]:
            - link " Generate Manual Assembly / Pick Map" [ref=e165] [cursor=pointer]:
              - /url: /AssemblyMap/ManualAMGPickMap
              - generic [ref=e166]: 
              - text: Generate Manual Assembly / Pick Map
          - listitem [ref=e167]:
            - link " Assembly Map Generations" [ref=e168] [cursor=pointer]:
              - /url: /assemblymap/AssemblyMapGenerations
              - generic [ref=e169]: 
              - text: Assembly Map Generations
      - listitem [ref=e170]:
        - link " SWM " [ref=e172] [cursor=pointer]:
          - /url: "#SWM_reports"
          - generic [ref=e173]: 
          - generic [ref=e174]:
            - text: SWM
            - generic [ref=e175]: 
        - list:
          - listitem [ref=e176]:
            - link " SWM Dashboard" [ref=e177] [cursor=pointer]:
              - /url: /swm/dashboard
              - generic [ref=e178]: 
              - text: SWM Dashboard
          - listitem [ref=e179]:
            - link " SWM Rules" [ref=e180] [cursor=pointer]:
              - /url: /swm/rules
              - generic [ref=e181]: 
              - text: SWM Rules
          - listitem [ref=e182]:
            - link " SWM Policies" [ref=e183] [cursor=pointer]:
              - /url: /swm/policies
              - generic [ref=e184]: 
              - text: SWM Policies
          - listitem [ref=e185]:
            - link " Manual SWM" [ref=e186] [cursor=pointer]:
              - /url: /swm/ManualSWMSelection
              - generic [ref=e187]: 
              - text: Manual SWM
          - listitem [ref=e188]:
            - link " Automate SWM Policies" [ref=e189] [cursor=pointer]:
              - /url: /swm/automatepolicies
              - generic [ref=e190]: 
              - text: Automate SWM Policies
      - listitem [ref=e191]:
        - link " Genealogy " [ref=e193] [cursor=pointer]:
          - /url: "#Genealogy-report"
          - generic [ref=e194]: 
          - generic [ref=e195]:
            - text: Genealogy
            - generic [ref=e196]: 
        - list:
          - listitem [ref=e197]:
            - link " Genealogy Policies" [ref=e198] [cursor=pointer]:
              - /url: /genealogy/index
              - generic [ref=e199]: 
              - text: Genealogy Policies
          - listitem [ref=e200]:
            - link " Genealogy Table" [ref=e201] [cursor=pointer]:
              - /url: /Genealogy/GenealogyRelationship
              - generic [ref=e202]: 
              - text: Genealogy Table
      - listitem [ref=e203]:
        - list [ref=e204]:
          - listitem [ref=e205]:
            - link " WCM" [ref=e206] [cursor=pointer]:
              - /url: /Wcm/Index
              - generic [ref=e207]: 
              - text: WCM
      - listitem [ref=e208]:
        - link " Manage Work Centers" [ref=e209] [cursor=pointer]:
          - /url: /WorkCenter/Index
          - generic [ref=e210]: 
          - text: Manage Work Centers
      - listitem [ref=e211]:
        - link " Cluster Detection " [ref=e213] [cursor=pointer]:
          - /url: "#ClusterDetection-report"
          - generic [ref=e214]: 
          - generic [ref=e215]:
            - text: Cluster Detection
            - generic [ref=e216]: 
        - list:
          - listitem [ref=e217]:
            - link " Dashboard" [ref=e218] [cursor=pointer]:
              - /url: /ClusterDetection/Index
              - generic [ref=e219]: 
              - text: Dashboard
          - listitem [ref=e220]:
            - link " Analysis Queue" [ref=e221] [cursor=pointer]:
              - /url: /ClusterDetection/Queue
              - generic [ref=e222]: 
              - text: Analysis Queue
          - listitem [ref=e223]:
            - link " Run on Data" [ref=e224] [cursor=pointer]:
              - /url: /ClusterDetection/RunOnData
              - generic [ref=e225]: 
              - text: Run on Data
          - listitem [ref=e226]:
            - link " Custom Signatures" [ref=e227] [cursor=pointer]:
              - /url: /ClusterDetection/Signatures
              - generic [ref=e228]: 
              - text: Custom Signatures
          - listitem [ref=e229]:
            - link " Pattern Rules" [ref=e230] [cursor=pointer]:
              - /url: /ClusterDetection/Rules
              - generic [ref=e231]: 
              - text: Pattern Rules
          - listitem [ref=e232]:
            - link " Policies & Recipes" [ref=e233] [cursor=pointer]:
              - /url: /ClusterDetection/Policies
              - generic [ref=e234]: 
              - text: Policies & Recipes
          - listitem [ref=e235]:
            - link " Wafer Simulator" [ref=e236] [cursor=pointer]:
              - /url: /ClusterDetection/Simulator
              - generic [ref=e237]: 
              - text: Wafer Simulator
    - generic [ref=e239]:
      - table [ref=e241]:
        - rowgroup [ref=e242]:
          - 'row "LOTS SELECTED: 1 WAFERS SELECTED: 1 DEVICE NAME: 4670 TEST PROGRAM NAME: PREBAKE POLICY NAME: GDBN-REG-Policy-Edited" [ref=e243]':
            - 'cell "LOTS SELECTED: 1 WAFERS SELECTED: 1" [ref=e244]':
              - text: "LOTS SELECTED: 1"
              - text: "WAFERS SELECTED: 1"
            - 'cell "DEVICE NAME: 4670" [ref=e245]'
            - 'cell "TEST PROGRAM NAME: PREBAKE" [ref=e246]'
            - 'cell "POLICY NAME: GDBN-REG-Policy-Edited" [ref=e247]'
      - generic [ref=e248]:
        - generic [ref=e249]:
          - generic [ref=e250]:
            - generic [ref=e251]: Lots/Wafers
            - listbox [ref=e252] [cursor=pointer]:
              - option "73631~1" [selected] [ref=e253]
          - generic [ref=e254]:
            - generic [ref=e255]:
              - text: GDBN Rule Details
              - generic [ref=e257]:
                - button "SFM Raw Data Detail" [ref=e258] [cursor=pointer]
                - button "ALL WAFERS" [ref=e259] [cursor=pointer]
                - button "SFM Wafer Map" [ref=e260] [cursor=pointer]
                - button "RULE DETAILS" [ref=e261] [cursor=pointer]
                - button "GDBN-Z" [ref=e262] [cursor=pointer]
                - button "SFM Summary" [ref=e263] [cursor=pointer]
                - button "Filter Iteration Info" [ref=e264] [cursor=pointer]
            - generic [ref=e267]:
              - generic [ref=e268]:
                - generic [ref=e269]:
                  - link [ref=e270] [cursor=pointer]:
                    - /url: javascript:void(0)
                  - generic [ref=e272]: GDBN / GDBN-Z Rules
                - 'grid "GDBN / GDBN-Z Rules Action Rule Name Type Gross Filter Id Repeat Filter Id Minimum Die(s) for SFM Gross Filtering Minimum Die(s) for SFM Repeater Filtering Match Ratio Optimization Selection Match Ratio Target GDBN Percent Target GDBN Loss Target Initial SFM Gross Filtering Threshold Initial SFM Repeat Filtering Threshold Repeater Field Size (n*n) [Rows] Repeater Field Size (n*n) [Columns] Pass Bins Fail Bins GDBN Bin # GDBN Bin Name GDBNZ Bin # GDBNZ Bin Name GDBN-REG-Rule-Repeater 2 28 1 0.35 0.7 0 111 111 Page 1 of 1 20 View 1 - 1 of 1" [ref=e275]':
                  - rowgroup [ref=e276]:
                    - 'rowheader "Action Rule Name Type Gross Filter Id Repeat Filter Id Minimum Die(s) for SFM Gross Filtering Minimum Die(s) for SFM Repeater Filtering Match Ratio Optimization Selection Match Ratio Target GDBN Percent Target GDBN Loss Target Initial SFM Gross Filtering Threshold Initial SFM Repeat Filtering Threshold Repeater Field Size (n*n) [Rows] Repeater Field Size (n*n) [Columns] Pass Bins Fail Bins GDBN Bin # GDBN Bin Name GDBNZ Bin # GDBNZ Bin Name" [ref=e277]':
                      - columnheader "Action" [ref=e278]:
                        - generic [ref=e280]: Action
                      - columnheader "Rule Name" [ref=e281]:
                        - generic [ref=e283]: Rule Name
                      - columnheader "Type" [ref=e284]:
                        - generic [ref=e286]: Type
                      - columnheader "Gross Filter Id" [ref=e287]:
                        - generic [ref=e289]: Gross Filter Id
                      - columnheader "Repeat Filter Id" [ref=e290]:
                        - generic [ref=e292]: Repeat Filter Id
                      - columnheader "Minimum Die(s) for SFM Gross Filtering" [ref=e293]:
                        - generic [ref=e295]: Minimum Die(s) for SFM Gross Filtering
                      - columnheader "Minimum Die(s) for SFM Repeater Filtering" [ref=e296]:
                        - generic [ref=e298]: Minimum Die(s) for SFM Repeater Filtering
                      - columnheader "Match Ratio Optimization Selection" [ref=e299]:
                        - generic [ref=e301]: Match Ratio Optimization Selection
                      - columnheader "Match Ratio Target" [ref=e302]:
                        - generic [ref=e304]: Match Ratio Target
                      - columnheader "GDBN Percent Target" [ref=e305]:
                        - generic [ref=e307]: GDBN Percent Target
                      - columnheader "GDBN Loss Target" [ref=e308]:
                        - generic [ref=e310]: GDBN Loss Target
                      - columnheader "Initial SFM Gross Filtering Threshold" [ref=e311]:
                        - generic [ref=e313]: Initial SFM Gross Filtering Threshold
                      - columnheader "Initial SFM Repeat Filtering Threshold" [ref=e314]:
                        - generic [ref=e316]: Initial SFM Repeat Filtering Threshold
                      - columnheader "Repeater Field Size (n*n) [Rows]" [ref=e317]:
                        - generic [ref=e319]: Repeater Field Size (n*n) [Rows]
                      - columnheader "Repeater Field Size (n*n) [Columns]" [ref=e320]:
                        - generic [ref=e322]: Repeater Field Size (n*n) [Columns]
                      - columnheader "Pass Bins" [ref=e323]:
                        - generic [ref=e325]: Pass Bins
                      - columnheader "Fail Bins" [ref=e326]:
                        - generic [ref=e328]: Fail Bins
                      - 'columnheader "GDBN Bin #" [ref=e329]':
                        - generic [ref=e331]: "GDBN Bin #"
                      - columnheader "GDBN Bin Name" [ref=e332]:
                        - generic [ref=e334]: GDBN Bin Name
                      - 'columnheader "GDBNZ Bin #" [ref=e335]':
                        - generic [ref=e337]: "GDBNZ Bin #"
                      - columnheader "GDBNZ Bin Name" [ref=e338]:
                        - generic [ref=e340]: GDBNZ Bin Name
                - 'grid "GDBN / GDBN-Z Rules Action Rule Name Type Gross Filter Id Repeat Filter Id Minimum Die(s) for SFM Gross Filtering Minimum Die(s) for SFM Repeater Filtering Match Ratio Optimization Selection Match Ratio Target GDBN Percent Target GDBN Loss Target Initial SFM Gross Filtering Threshold Initial SFM Repeat Filtering Threshold Repeater Field Size (n*n) [Rows] Repeater Field Size (n*n) [Columns] Pass Bins Fail Bins GDBN Bin # GDBN Bin Name GDBNZ Bin # GDBNZ Bin Name GDBN-REG-Rule-Repeater 2 28 1 0.35 0.7 0 111 111 Page 1 of 1 20 View 1 - 1 of 1" [ref=e343]':
                  - rowgroup [ref=e344]:
                    - row:
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                      - gridcell
                    - row "GDBN-REG-Rule-Repeater 2 28 1 0.35 0.7 0 111 111" [selected] [ref=e345]:
                      - gridcell [ref=e346]:
                        - button [ref=e347] [cursor=pointer]
                      - gridcell "GDBN-REG-Rule-Repeater" [ref=e349]
                      - gridcell "2" [ref=e350]
                      - gridcell [ref=e351]
                      - gridcell "28" [ref=e352]
                      - gridcell [ref=e353]
                      - gridcell [ref=e354]
                      - gridcell "1" [ref=e355]
                      - gridcell [ref=e356]
                      - gridcell [ref=e357]
                      - gridcell [ref=e358]
                      - gridcell "0.35" [ref=e359]
                      - gridcell "0.7" [ref=e360]
                      - gridcell [ref=e361]
                      - gridcell [ref=e362]
                      - gridcell "0" [ref=e363]
                      - gridcell [ref=e364]
                      - gridcell "111" [ref=e365]
                      - gridcell [ref=e366]
                      - gridcell "111" [ref=e367]
                      - gridcell [ref=e368]
              - group [ref=e370]:
                - row "Page 1 of 1 20 View 1 - 1 of 1" [ref=e371]:
                  - rowgroup [ref=e372]:
                    - row "Page 1 of 1 20 View 1 - 1 of 1" [ref=e373]:
                      - cell "Page 1 of 1 20" [ref=e374]:
                        - table [ref=e375]:
                          - rowgroup [ref=e376]:
                            - row "Page 1 of 1 20" [ref=e377]:
                              - cell [ref=e378]
                              - cell [ref=e380]
                              - cell [ref=e382]
                              - cell "Page 1 of 1" [ref=e384]:
                                - text: Page
                                - textbox [ref=e385]: "1"
                                - text: of 1
                              - cell [ref=e386]
                              - cell [ref=e388]
                              - cell [ref=e390]
                              - cell "20" [ref=e392]:
                                - listbox [ref=e393] [cursor=pointer]:
                                  - option "20" [selected]
                                  - option "50"
                                  - option "100"
                                  - option "200"
                      - cell [ref=e394]
                      - cell "View 1 - 1 of 1" [ref=e395]:
                        - generic [ref=e396]: View 1 - 1 of 1
            - generic [ref=e397]:
              - generic [ref=e399]: GDBN / GDBN-Z Bin Colors
              - generic [ref=e400]:
                - generic "Original Failed Die, SFM Gross Filtering Identifies as Gross Die (G)" [ref=e401]
                - generic "Original Failed Die, SFM Gross Filtering Identifies as Gross Die (G)" [ref=e402]: G
              - generic [ref=e403]:
                - generic "Original Passed Die, SFM Gross Filtering Identifies as Gross Die (G1)" [ref=e404]
                - generic "Original Passed Die, SFM Gross Filtering Identifies as Gross Die (G1)" [ref=e405]: G1
              - generic [ref=e406]:
                - generic "Original Failed Die, SFM Gross and Repeater Filtering Identifies as Gross Die (G) and Repeater Die (R)" [ref=e407]
                - generic "Original Failed Die, SFM Gross and Repeater Filtering Identifies as Gross Die (G) and Repeater Die (R)" [ref=e408]: GR
              - generic [ref=e409]:
                - generic "Original Pass Die, SFM Gross Filtering Identifies as Gross Die (G1) and Repeater Filtering Identifies as Repeater Die (R)" [ref=e410]
                - generic "Original Pass Die, SFM Gross Filtering Identifies as Gross Die (G1) and Repeater Filtering Identifies as Repeater Die (R)" [ref=e411]: G1R
              - generic [ref=e412]:
                - generic "Original Failed Die, SFM Repeater Filtering Identifies as Repeater Die (R)" [ref=e413]
                - generic "Original Failed Die, SFM Repeater Filtering Identifies as Repeater Die (R)" [ref=e414]: R
              - generic [ref=e415]:
                - generic "Original Passed Die, SFM Repeater Filtering Identifies as Repeater Die (R1)" [ref=e416]
                - generic "Original Passed Die, SFM Repeater Filtering Identifies as Repeater Die (R1)" [ref=e417]: R1
              - generic [ref=e418]:
                - generic "Failed Die" [ref=e419]
                - generic "Failed Die" [ref=e420]: "0"
              - generic [ref=e421]:
                - generic "Pass Die" [ref=e422]
                - generic "Pass Die" [ref=e423]: "1"
              - generic [ref=e424]:
                - generic "GDBN-Z" [ref=e425]
                - generic "GDBN-Z" [ref=e426]: Z
        - generic [ref=e428]:
          - list [ref=e429]:
            - listitem [ref=e430]:
              - link "Wafer Map" [ref=e431]:
                - /url: "#wafer-map"
            - listitem [ref=e432]:
              - link "Stats" [ref=e433] [cursor=pointer]:
                - /url: "#stats"
            - listitem
          - generic [ref=e437]:
            - generic [ref=e438]:
              - generic [ref=e440]: SFM WAFER
              - generic [ref=e442]: "4670"
              - generic [ref=e443]:
                - generic [ref=e444]:
                  - generic [ref=e445]:
                    - generic "PREBAKE" [ref=e446]: "Test Program: PREBAKE"
                    - generic [ref=e447]: "Lot ID: 73631"
                  - generic [ref=e448]:
                    - generic "1" [ref=e449]: "Wafer ID: 1"
                    - generic [ref=e450]: "Original Yield: 91.7679"
                  - generic [ref=e451]:
                    - generic "741" [ref=e452]: "Dies Count (T/P/F): 741/666/64"
                    - generic [ref=e453]: "GDBN Yield: 89.8786"
                - generic [ref=e454]:
                  - text: 
                  - link "Legend" [ref=e455] [cursor=pointer]:
                    - /url: "#"
                  - button "Zoom" [ref=e456] [cursor=pointer]
            - generic [ref=e457]:
              - generic [ref=e459]: BINARY WAFER
              - generic [ref=e461]: "4670"
              - generic [ref=e462]:
                - generic [ref=e463]:
                  - generic [ref=e464]:
                    - generic "PREBAKE" [ref=e465]: "Test Program: PREBAKE"
                    - generic [ref=e466]: "Lot ID: 73631"
                  - generic [ref=e467]:
                    - generic "1" [ref=e468]: "Wafer ID: 1"
                    - generic [ref=e469]: "Notch: R"
                  - generic [ref=e470]:
                    - generic "741" [ref=e471]: "Dies Count (T/P/F): 741/680/50"
                    - generic [ref=e472]: "Yield: 91.76788"
                - generic [ref=e473]:
                  - text: 
                  - link "Legend" [ref=e474] [cursor=pointer]:
                    - /url: "#"
                  - button "Zoom" [ref=e475] [cursor=pointer]
            - generic [ref=e476]:
              - generic [ref=e478]: BIN WAFER
              - generic [ref=e480]: "4670"
              - generic [ref=e481]:
                - generic [ref=e482]:
                  - generic [ref=e483]:
                    - generic "PREBAKE" [ref=e484]: "Test Program: PREBAKE"
                    - generic [ref=e485]: "Lot ID: 73631"
                  - generic [ref=e486]:
                    - generic "1" [ref=e487]: "Wafer ID: 1"
                    - generic [ref=e488]: "Notch: R"
                  - generic [ref=e489]:
                    - generic "741" [ref=e490]: "Dies Count (T/P/F): 741/680/50"
                    - generic [ref=e491]: "Yield: 91.76788"
                - generic [ref=e492]:
                  - text: 
                  - link "Legend" [ref=e493] [cursor=pointer]:
                    - /url: "#"
                  - button "Zoom" [ref=e494] [cursor=pointer]
        - generic [ref=e505]:
          - button "Zoom" [ref=e509] [cursor=pointer]
          - img [ref=e513]:
            - generic [ref=e529]: Count
            - generic "By Wafer, Pass and Fail count (Fail by Failure type)" [ref=e535]: By Wafer, Pass andFail count (Fail byFailure type)
            - generic [ref=e536]:
              - generic [ref=e538]: "666"
              - generic [ref=e540]: "50"
              - generic [ref=e542]: "14"
            - generic [ref=e543]:
              - generic [ref=e544]: PASS
              - generic [ref=e545]: 1[1]
              - generic [ref=e546]: ORIGINAL FAIL
              - generic [ref=e547]: GDBN FAIL
            - generic [ref=e548]:
              - generic [ref=e549]: "0"
              - generic [ref=e550]: "200"
              - generic [ref=e551]: "400"
              - generic [ref=e552]: "600"
              - generic [ref=e553]: "800"
          - button "Zoom" [ref=e560] [cursor=pointer]
          - img [ref=e564]:
            - generic [ref=e580]: Count
            - generic "By Lot, Pass and Fail count (Fail by Failure type)" [ref=e586]: By Lot, Pass andFail count (Fail byFailure type)
            - generic [ref=e587]:
              - generic [ref=e589]: "666"
              - generic [ref=e591]: "50"
              - generic [ref=e593]: "14"
            - generic [ref=e594]:
              - generic [ref=e595]: PASS
              - generic [ref=e596]: "73631"
              - generic [ref=e597]: ORIGINAL FAIL
              - generic [ref=e598]: GDBN FAIL
            - generic [ref=e599]:
              - generic [ref=e600]: "0"
              - generic [ref=e601]: "250"
              - generic [ref=e602]: "500"
              - generic [ref=e603]: "750"
          - button "Zoom" [ref=e610] [cursor=pointer]
      - generic [ref=e611]:
        - generic [ref=e612]:
          - button "PRINT MAP TO EXPORT" [disabled] [ref=e613]
          - button "GENERATE ASSEMBLY MAP" [disabled] [ref=e614]
          - button "DOWN GRADE / SCRAP DIE" [ref=e615] [cursor=pointer]
          - button "SAVE TO YIELDWERX" [ref=e616] [cursor=pointer]
          - button "PRINT/ EXPORT ALL" [disabled] [ref=e617]
        - text: 
  - generic [ref=e619]:
    - text: "Copyright © 2026 yieldWerx Technologies, Inc. All rights reserved. Page Load Time: 191 ms, 0.191 sec"
    - generic [ref=e620]: Version 4.2.27.22022
  - text:  
```

# Test source

```ts
  139 |   const src = s.sources.get(s.waferIds[0] as string) as number;
  140 |   expect(gdbnInvariants(nw, src, PS.MG).violations).toEqual([]);
  141 | });
  142 | 
  143 | Then(
  144 |   'the saved wafer satisfies the GDBN die invariants against the latest MG wafer of lot {string} wafer {string}',
  145 |   async ({ scenarioState }, lot: string, waferId: string) => {
  146 |     const nw = scenarioState.get('newWafer') as number;
  147 |     const mg = wafersOf(lot, waferId, PS.MG).filter((w) => w.seq < nw)[0];
  148 |     expect(mg, `an MG (-6) wafer of lot ${lot} wafer ${waferId} saved before the MZ wafer`).toBeDefined();
  149 |     expect(gdbnInvariants(nw, (mg as WaferRow).seq, PS.MZ).violations).toEqual([]);
  150 |   },
  151 | );
  152 | 
  153 | // ---------- GDBN-Z panels (020, 021) ----------
  154 | 
  155 | When('the user clicks {string} under {string}', async ({ manualGdbnPage, page }, button: string, group: string) => {
  156 |   expect([button, group]).toEqual(['GDBN-Z', 'GDBN Rule Details']);
  157 |   await manualGdbnPage.openPanel('gdbn-z');
  158 |   await expect(page.getByTestId('all-gdbnz-wafer')).toBeVisible();
  159 | });
  160 | 
  161 | Then('the GDBN-Z wafer window shows its header and a die tooltip on hover', async ({ manualGdbnPage }) => {
  162 |   const text = (await manualGdbnPage.panelDialog.innerText()).replace(/\s+/g, ' ');
  163 |   expect(text).toMatch(/GDBN-Z WAFER/i);
  164 |   expect(text).toMatch(/No\. of Wafers:\s*\d+/i);
  165 |   const charts = await manualGdbnPage.dialogChartIds();
  166 |   expect(charts.length, 'a GDBN-Z wafer chart').toBeGreaterThan(0);
  167 |   expect(await manualGdbnPage.hoverFirstDie(charts[0] as string), 'die tooltip').not.toBe('');
  168 | });
  169 | 
  170 | Then('the All GDBN-Z Wafers window shows one wafer for lot {string} wafer {string}', async ({ manualGdbnPage }, lot: string, waferId: string) => {
  171 |   const d = manualGdbnPage.panelDialog;
  172 |   await expect(d.getByTestId('btn-save-gdbnz-to-yieldwerx')).toBeVisible({ timeout: 60_000 });
  173 |   const text = (await d.innerText()).replace(/\s+/g, ' ');
  174 |   expect(text).toContain(`Lot ID: ${lot}`);
  175 |   expect(text).toContain(`Wafer ID: ${waferId}`);
  176 |   expect((text.match(/Wafer ID:/g) ?? []).length, 'exactly one wafer in All GDBN-Z Wafers').toBe(1);
  177 | });
  178 | 
  179 | When('the user clicks {string} in the All GDBN-Z Wafers window', async ({ manualGdbnPage }, button: string) => {
  180 |   expect(button).toBe('SAVE TO YIELDWERX');
  181 |   await manualGdbnPage.saveGdbnzToYieldwerx();
  182 | });
  183 | 
  184 | const PANEL_BUTTON: Record<string, string> = {
  185 |   'SFM Raw Data Details': 'sfm-raw-data-detail',
  186 |   'All Wafers': 'all-wafers',
  187 |   'SFM Wafer Map': 'sfm-wafer-map',
  188 |   'Rule Details': 'rule-detail-gdbn',
  189 |   'SFM Summary': 'sfm-summary',
  190 |   'Filter Iteration Info': 'filter-iteration-info',
  191 | };
  192 | 
  193 | Then('each of these panels opens with content when clicked:', async ({ manualGdbnPage, page, $testInfo }, table: DataTable) => {
  194 |   const problems: string[] = [];
  195 |   for (const { panel } of table.hashes() as { panel: string }[]) {
  196 |     if (panel === 'Stats' || panel === 'Legend') {
  197 |       const id = panel === 'Stats' ? 'histogram-map-tab' : '1_legend';
  198 |       await page.getByTestId(id).click();
  199 |       const visibleText = await manualGdbnPage.visiblePanelText();
  200 |       if (!visibleText) problems.push(`${panel}: no content after clicking`);
  201 |       if (panel === 'Stats') await page.getByTestId('wafer-map-tab').click();
  202 |       continue;
  203 |     }
  204 |     const id = PANEL_BUTTON[panel];
  205 |     if (!id) {
  206 |       problems.push(`${panel}: no control mapped`);
  207 |       continue;
  208 |     }
  209 |     const text = await manualGdbnPage.openPanel(id);
  210 |     await $testInfo.attach(`panel: ${panel}`, { body: text, contentType: 'text/plain' });
  211 |     const charts = (await manualGdbnPage.dialogChartIds()).length;
  212 |     const body = text.replace(/×|Close/g, '').replace(panel, '').trim();
  213 |     if (body.length < 20 && charts === 0) problems.push(`${panel}: opened without content ("${text}")`);
  214 |     await manualGdbnPage.closeAllDialogs();
  215 |     // TC-021 classification: after a user's Close the page must be usable again (no backdrop left behind).
  216 |     const left = await manualGdbnPage.backdropCount();
  217 |     if (left > 0) {
  218 |       problems.push(
  219 |         `${panel}: ${left} modal backdrop(s) remain after Close (${manualGdbnPage.lastCloseWasRealClick ? 'real user click' : 'click dispatched after the real click was refused'}) and block the next control`,
  220 |       );
  221 |       break;
  222 |     }
  223 |   }
  224 |   expect(problems).toEqual([]);
  225 | });
  226 | 
  227 | Then(
  228 |   /^"Rule Details" shows Initial SFM Gross Filtering Threshold "([\d.]+)"(?:, Initial SFM Repeater Filtering Threshold "([\d.]+)" and GDBN-Z Threshold "([\d.]+)")?$/,
  229 |   async ({ manualGdbnPage }, gross: string, rep: string | undefined, z: string | undefined) => {
  230 |     await manualGdbnPage.openPanel('rule-detail-gdbn');
  231 |     // The Fields / Details grid fills after the dialog opens; wait (bounded) for a value after the threshold label.
  232 |     let text = '';
  233 |     await expect
  234 |       .poll(async () => (text = (await manualGdbnPage.panelDialog.innerText()).replace(/\s+/g, ' ')), { timeout: 30_000 })
  235 |       .toMatch(/Initial SFM Gross Filtering Threshold\s*:?\s*[\d.]+/i)
  236 |       .catch(() => undefined);
  237 |     await manualGdbnPage.closeAllDialogs();
  238 |     const after = (label: string): string | undefined => text.match(new RegExp(`${label}\\s*:?\\s*([\\d.]+)`, 'i'))?.[1];
> 239 |     expect(after('Initial SFM Gross Filtering Threshold'), `Rule Details text: ${text.slice(0, 400)}`).toBe(gross);
      |                                                                                                        ^ Error: Rule Details text: × Rule Details Fields Details Rule Name Type Gross Filter Id Repeat Filter Id Minimum Die(s) for SFM Gross Filtering Minimum Die(s) for SFM Repeater Filtering Match Ratio Optimization Selection Match Ratio Target GDBN Percent Target GDBN Loss Target Initial SFM Gross Filtering Threshold Initial SFM Repeat Filtering Threshold Repeater Field Size (n*n) [Rows] Repeater Field Size (n*n) [Columns] Pass
  240 |     if (rep) expect(after('Initial SFM Repeat(?:er)? Filtering Threshold')).toBe(rep);
  241 |     if (z) expect(after('GDBN-Z Threshold')).toBe(z);
  242 |   },
  243 | );
  244 | 
  245 | Then(
  246 |   'the GDBN \\/ GDBN-Z Rules list in the left column contains {string} with an {string} action',
  247 |   async ({ manualGdbnPage }, rule: string, action: string) => {
  248 |     expect(action).toBe('Edit');
  249 |     expect(await manualGdbnPage.leftRuleNames()).toContain(rule);
  250 |     await expect(manualGdbnPage.leftRuleEdit(rule)).toBeVisible();
  251 |   },
  252 | );
  253 | 
  254 | Then('the GDBN \\/ GDBN-Z Bin Colors list in the left column has one entry per active GDBN_BinColors row', async ({ manualGdbnPage }) => {
  255 |   const names = query('select Name n from GDBN_BinColors order by ID').map((r) => String(r.n));
  256 |   expect(await manualGdbnPage.leftBinColorNames()).toEqual(names);
  257 | });
  258 | 
  259 | Then('the right column shows {string}, {string} and {string}', async ({ manualGdbnPage }, a: string, b: string, c: string) => {
  260 |   const text = (await manualGdbnPage.bodyText()).toLowerCase();
  261 |   for (const t of [a, b, c]) expect(text, `"${t}"`).toContain(t.toLowerCase());
  262 | });
  263 | 
  264 | When('the user clicks {string} and then {string}', async ({ manualGdbnPage, page }, first: string, second: string) => {
  265 |   expect([first, second]).toEqual(['GDBN-Z', 'All SFM Wafers']);
  266 |   await manualGdbnPage.openPanel('gdbn-z');
  267 |   await page.getByTestId('all-sfm-wafer').click();
  268 |   await expect(page.getByTestId('mydialog-all-sfm-wafer')).toBeVisible({ timeout: 60_000 });
  269 | });
  270 | 
  271 | Then('the All SFM Wafers window shows its header, a die tooltip on hover and a Legend', async ({ manualGdbnPage, page }) => {
  272 |   const d = page.getByTestId('mydialog-all-sfm-wafer');
  273 |   const text = (await d.innerText()).replace(/\s+/g, ' ');
  274 |   expect(text).toMatch(/SFM WAFER/);
  275 |   expect(text).toMatch(/Lot ID:\s*\d+/);
  276 |   const chart = await d.evaluate((e) => e.querySelector('.highcharts-container')?.parentElement?.id ?? '');
  277 |   expect(chart, 'an SFM wafer chart').not.toBe('');
  278 |   expect(await manualGdbnPage.hoverFirstDie(chart), 'die tooltip').not.toBe('');
  279 |   await expect(d.getByText('Legend').first()).toBeVisible();
  280 | });
  281 | 
  282 | When('the user closes the All SFM Wafers and GDBN-Z windows', async ({ manualGdbnPage }) => {
  283 |   await manualGdbnPage.closeAllDialogs();
  284 | });
  285 | 
  286 | When('the user zooms in on the {string} chart', async ({ manualGdbnPage, page, scenarioState }, title: string) => {
  287 |   expect(title).toBe('Die Loss');
  288 |   scenarioState.set('zoomBefore', await manualGdbnPage.chartExtremes(title));
  289 |   await page.getByTestId('btn-die-lost').click();
  290 |   await manualGdbnPage.panelDialog.waitFor({ state: 'visible', timeout: 60_000 });
  291 |   await expect.poll(() => manualGdbnPage.chartExtremes(title, true), { timeout: 30_000 }).not.toBeNull();
  292 |   scenarioState.set('zoomAfter', await manualGdbnPage.chartExtremes(title, true));
  293 | });
  294 | 
  295 | Then('the visible axis range of the {string} chart is narrower than before the zoom', async ({ scenarioState }, title: string) => {
  296 |   expect(title).toBe('Die Loss');
  297 |   const b = scenarioState.get('zoomBefore') as { x: number[]; y: number[] } | null;
  298 |   const a = scenarioState.get('zoomAfter') as { x: number[]; y: number[] } | null;
  299 |   expect(b && a, 'axis extremes before and after zoom').toBeTruthy();
  300 |   const span = (r: number[]): number => (r[1] as number) - (r[0] as number);
  301 |   const narrower = span((a as { x: number[] }).x) < span((b as { x: number[] }).x) || span((a as { y: number[] }).y) < span((b as { y: number[] }).y);
  302 |   expect(narrower, `before ${JSON.stringify(b)} after ${JSON.stringify(a)}`).toBe(true);
  303 | });
  304 | 
  305 | // ---------- exports (022) ----------
  306 | 
  307 | Then('the download contains one PNG file per chart displayed on the Manual GDBN \\/ GDBN-Z window', async ({ manualGdbnPage, scenarioState }) => {
  308 |   const downloads = (scenarioState.get('downloads') as Download[] | undefined) ?? [];
  309 |   const charts = (await manualGdbnPage.chartTitles()).length + (await manualGdbnPage.waferMapTitles()).length;
  310 |   const pngs = downloads.filter((d) => /\.png$/i.test(d.suggestedFilename()));
  311 |   expect(pngs.length, `PNG downloads vs ${charts} charts`).toBe(charts);
  312 | });
  313 | 
  314 | Then('a non-empty file is downloaded', async ({ scenarioState }) => {
  315 |   const downloads = (scenarioState.get('downloads') as Download[] | undefined) ?? [];
  316 |   expect(downloads.length).toBeGreaterThan(0);
  317 |   const p = await (downloads[0] as Download).path();
  318 |   expect(fs.statSync(p).size).toBeGreaterThan(0);
  319 | });
  320 | 
  321 | // ---------- Down Grade / Scrap Die (023, 029) ----------
  322 | 
  323 | /** Two dies that stay pass dies after the GDBN calculation: pass dies on the MG wafer saved for this lot/wafer/policy. */
  324 | function chooseTwoPassDies(lot: string, waferId: string, policy: string): { x: number; y: number }[] {
  325 |   const mg = wafersOf(lot, waferId, PS.MG).find((w) => w.policy === policy);
  326 |   if (!mg) throw new Error(`No MG (-6) wafer of lot ${lot} wafer ${waferId} for policy ${policy}: TC-GDBN-REG-019 must have saved one first`);
  327 |   const p = passDies(mg.seq, mg.program);
  328 |   if (p.length < 2) throw new Error(`MG wafer ${mg.seq} has fewer than 2 pass dies`);
  329 |   return p.slice(0, 2).map((d) => ({ x: d.x, y: d.y }));
  330 | }
  331 | 
  332 | Given('two dies that are pass dies after calculation are chosen from the database', async ({ scenarioState }) => {
  333 |   const s = sel(scenarioState);
  334 |   scenarioState.set('chosenDies', chooseTwoPassDies(s.lot, s.waferIds[0] as string, s.policy));
  335 | });
  336 | 
  337 | Then('the {string} and {string} fields cannot be edited', async ({ manualGdbnPage }, a: string, b: string) => {
  338 |   for (const label of [a, b]) expect(await manualGdbnPage.downgradeFieldEditable(label), `"${label}" editable`).toBe(false);
  339 | });
```