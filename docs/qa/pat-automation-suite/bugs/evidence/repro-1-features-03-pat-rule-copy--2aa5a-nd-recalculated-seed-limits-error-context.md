# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: features\03-pat-rule-copy-edit.feature.spec.js >> PAT Rule copy and edit >> TC-PAT-REG-010 - Verify that editing a Static PAT rule saves the new K and recalculated seed limits
- Location: .features-gen\features\03-pat-rule-copy-edit.feature.spec.js:43:7

# Error details

```
Error: Create PAT Rule did not close after Save; messages: Please enter failed Upper PAT Hard Bin number. | Please enter failed Upper PAT Soft Bin number.
```

# Page snapshot

```yaml
- generic [ref=e1]:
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
        - list [ref=e78]:
          - listitem [ref=e79]:
            - link " PAT " [ref=e80] [cursor=pointer]:
              - /url: "#PAT-report"
              - generic [ref=e81]: 
              - generic [ref=e82]:
                - text: PAT
                - generic [ref=e83]: 
            - list [ref=e84]:
              - listitem [ref=e85]:
                - link " PAT Dashboard" [ref=e86] [cursor=pointer]:
                  - /url: /PATDashboard/Index
                  - generic [ref=e87]: 
                  - text: PAT Dashboard
              - listitem [ref=e88]:
                - link " PAT Radial Zones" [ref=e89] [cursor=pointer]:
                  - /url: /PAT/PATRadialZones
                  - generic [ref=e90]: 
                  - text: PAT Radial Zones
              - listitem [ref=e91]:
                - link " PAT Rules" [ref=e92] [cursor=pointer]:
                  - /url: /Rules/index
                  - generic [ref=e93]: 
                  - text: PAT Rules
              - listitem [ref=e94]:
                - link " PAT Policies" [ref=e95] [cursor=pointer]:
                  - /url: /Policies/Index
                  - generic [ref=e96]: 
                  - text: PAT Policies
              - listitem [ref=e97]:
                - link " Manual PAT" [ref=e98] [cursor=pointer]:
                  - /url: /PAT/ManualPatSelectionNew?Type=2
                  - generic [ref=e99]: 
                  - text: Manual PAT
              - listitem [ref=e100]:
                - link " Automate Business Rules" [ref=e101] [cursor=pointer]:
                  - /url: /AutomateBusinessRules/Index?IsGDBN=False
                  - generic [ref=e102]: 
                  - text: Automate Business Rules
          - listitem [ref=e103]:
            - link " MVPAT " [ref=e104] [cursor=pointer]:
              - /url: "#MVPAT-report"
              - generic [ref=e105]: 
              - generic [ref=e106]:
                - text: MVPAT
                - generic [ref=e107]: 
            - list:
              - listitem [ref=e108]:
                - link " MVPAT Dashboard" [ref=e109] [cursor=pointer]:
                  - /url: /mvpat/dashboard
                  - generic [ref=e110]: 
                  - text: MVPAT Dashboard
              - listitem [ref=e111]:
                - link " MVPAT Rules" [ref=e112] [cursor=pointer]:
                  - /url: /mvpat/rules
                  - generic [ref=e113]: 
                  - text: MVPAT Rules
              - listitem [ref=e114]:
                - link " MVPAT Policies" [ref=e115] [cursor=pointer]:
                  - /url: /mvpat/policies
                  - generic [ref=e116]: 
                  - text: MVPAT Policies
              - listitem [ref=e117]:
                - link " Manual MVPAT" [ref=e118] [cursor=pointer]:
                  - /url: /mvpat/ManualMVPATSelection
                  - generic [ref=e119]: 
                  - text: Manual MVPAT
              - listitem [ref=e120]:
                - link " Automate MVPAT Policies" [ref=e121] [cursor=pointer]:
                  - /url: /mvpat/automatepolicies
                  - generic [ref=e122]: 
                  - text: Automate MVPAT Policies
      - listitem [ref=e123]:
        - link " GDBN / GDBN-Z " [ref=e125] [cursor=pointer]:
          - /url: "#GDBN-report"
          - generic [ref=e126]: 
          - generic [ref=e127]:
            - text: GDBN / GDBN-Z
            - generic [ref=e128]: 
        - list:
          - listitem [ref=e129]:
            - link " GDBN Dashboard" [ref=e130] [cursor=pointer]:
              - /url: /GDBNDashboard/Index
              - generic [ref=e131]: 
              - text: GDBN Dashboard
          - listitem [ref=e132]:
            - link " GDBN-Z Dashboard" [ref=e133] [cursor=pointer]:
              - /url: /GDBNZDashboard/Index
              - generic [ref=e134]: 
              - text: GDBN-Z Dashboard
          - listitem [ref=e135]:
            - link " GDBN / GDBN-Z Bin Colors" [ref=e136] [cursor=pointer]:
              - /url: /GDBN/UpdateBinColors
              - generic [ref=e137]: 
              - text: GDBN / GDBN-Z Bin Colors
          - listitem [ref=e138]:
            - link " GDBN Filters" [ref=e139] [cursor=pointer]:
              - /url: /GDBN/AddFilters
              - generic [ref=e140]: 
              - text: GDBN Filters
          - listitem [ref=e141]:
            - link " GDBN / GDBN-Z Rules" [ref=e142] [cursor=pointer]:
              - /url: /GDBNRules/index
              - generic [ref=e143]: 
              - text: GDBN / GDBN-Z Rules
          - listitem [ref=e144]:
            - link " GDBN / GDBN-Z Policies" [ref=e145] [cursor=pointer]:
              - /url: /Policies/IndexG
              - generic [ref=e146]: 
              - text: GDBN / GDBN-Z Policies
          - listitem [ref=e147]:
            - link " Manual GDBN / GDBN-Z" [ref=e148] [cursor=pointer]:
              - /url: /GDBN/ManualGDBNSelection?Type=1
              - generic [ref=e149]: 
              - text: Manual GDBN / GDBN-Z
          - listitem [ref=e150]:
            - link " Automate Business Rules" [ref=e151] [cursor=pointer]:
              - /url: /AutomateBusinessRules/GDBNAutomate
              - generic [ref=e152]: 
              - text: Automate Business Rules
      - listitem [ref=e153]:
        - link " Assembly Map " [ref=e155] [cursor=pointer]:
          - /url: "#AssemblyMap-report"
          - generic [ref=e156]: 
          - generic [ref=e157]:
            - text: Assembly Map
            - generic [ref=e158]: 
        - list:
          - listitem [ref=e159]:
            - link " Assembly Map Policies" [ref=e160] [cursor=pointer]:
              - /url: /AssemblyMap/index
              - generic [ref=e161]: 
              - text: Assembly Map Policies
          - listitem [ref=e162]:
            - link " Manual AMG Policy Execution" [ref=e163] [cursor=pointer]:
              - /url: /assemblymap/ManualAMGPolicySelection
              - generic [ref=e164]: 
              - text: Manual AMG Policy Execution
          - listitem [ref=e165]:
            - link " Generate Manual Assembly / Pick Map" [ref=e166] [cursor=pointer]:
              - /url: /AssemblyMap/ManualAMGPickMap
              - generic [ref=e167]: 
              - text: Generate Manual Assembly / Pick Map
          - listitem [ref=e168]:
            - link " Assembly Map Generations" [ref=e169] [cursor=pointer]:
              - /url: /assemblymap/AssemblyMapGenerations
              - generic [ref=e170]: 
              - text: Assembly Map Generations
      - listitem [ref=e171]:
        - link " SWM " [ref=e173] [cursor=pointer]:
          - /url: "#SWM_reports"
          - generic [ref=e174]: 
          - generic [ref=e175]:
            - text: SWM
            - generic [ref=e176]: 
        - list:
          - listitem [ref=e177]:
            - link " SWM Dashboard" [ref=e178] [cursor=pointer]:
              - /url: /swm/dashboard
              - generic [ref=e179]: 
              - text: SWM Dashboard
          - listitem [ref=e180]:
            - link " SWM Rules" [ref=e181] [cursor=pointer]:
              - /url: /swm/rules
              - generic [ref=e182]: 
              - text: SWM Rules
          - listitem [ref=e183]:
            - link " SWM Policies" [ref=e184] [cursor=pointer]:
              - /url: /swm/policies
              - generic [ref=e185]: 
              - text: SWM Policies
          - listitem [ref=e186]:
            - link " Manual SWM" [ref=e187] [cursor=pointer]:
              - /url: /swm/ManualSWMSelection
              - generic [ref=e188]: 
              - text: Manual SWM
          - listitem [ref=e189]:
            - link " Automate SWM Policies" [ref=e190] [cursor=pointer]:
              - /url: /swm/automatepolicies
              - generic [ref=e191]: 
              - text: Automate SWM Policies
      - listitem [ref=e192]:
        - link " Genealogy " [ref=e194] [cursor=pointer]:
          - /url: "#Genealogy-report"
          - generic [ref=e195]: 
          - generic [ref=e196]:
            - text: Genealogy
            - generic [ref=e197]: 
        - list:
          - listitem [ref=e198]:
            - link " Genealogy Policies" [ref=e199] [cursor=pointer]:
              - /url: /genealogy/index
              - generic [ref=e200]: 
              - text: Genealogy Policies
          - listitem [ref=e201]:
            - link " Genealogy Table" [ref=e202] [cursor=pointer]:
              - /url: /Genealogy/GenealogyRelationship
              - generic [ref=e203]: 
              - text: Genealogy Table
      - listitem [ref=e204]:
        - list [ref=e205]:
          - listitem [ref=e206]:
            - link " WCM" [ref=e207] [cursor=pointer]:
              - /url: /Wcm/Index
              - generic [ref=e208]: 
              - text: WCM
      - listitem [ref=e209]:
        - link " Manage Work Centers" [ref=e210] [cursor=pointer]:
          - /url: /WorkCenter/Index
          - generic [ref=e211]: 
          - text: Manage Work Centers
      - listitem [ref=e212]:
        - link " Cluster Detection " [ref=e214] [cursor=pointer]:
          - /url: "#ClusterDetection-report"
          - generic [ref=e215]: 
          - generic [ref=e216]:
            - text: Cluster Detection
            - generic [ref=e217]: 
        - list:
          - listitem [ref=e218]:
            - link " Dashboard" [ref=e219] [cursor=pointer]:
              - /url: /ClusterDetection/Index
              - generic [ref=e220]: 
              - text: Dashboard
          - listitem [ref=e221]:
            - link " Analysis Queue" [ref=e222] [cursor=pointer]:
              - /url: /ClusterDetection/Queue
              - generic [ref=e223]: 
              - text: Analysis Queue
          - listitem [ref=e224]:
            - link " Run on Data" [ref=e225] [cursor=pointer]:
              - /url: /ClusterDetection/RunOnData
              - generic [ref=e226]: 
              - text: Run on Data
          - listitem [ref=e227]:
            - link " Custom Signatures" [ref=e228] [cursor=pointer]:
              - /url: /ClusterDetection/Signatures
              - generic [ref=e229]: 
              - text: Custom Signatures
          - listitem [ref=e230]:
            - link " Pattern Rules" [ref=e231] [cursor=pointer]:
              - /url: /ClusterDetection/Rules
              - generic [ref=e232]: 
              - text: Pattern Rules
          - listitem [ref=e233]:
            - link " Policies & Recipes" [ref=e234] [cursor=pointer]:
              - /url: /ClusterDetection/Policies
              - generic [ref=e235]: 
              - text: Policies & Recipes
          - listitem [ref=e236]:
            - link " Wafer Simulator" [ref=e237] [cursor=pointer]:
              - /url: /ClusterDetection/Simulator
              - generic [ref=e238]: 
              - text: Wafer Simulator
    - generic [ref=e239]:
      - generic [ref=e243]:
        - heading " PAT Rules" [level=3] [ref=e244]:
          - generic [ref=e245]: 
          - text: PAT Rules
        - heading "yieldWerx PAT Rules" [level=5] [ref=e246]
      - generic [ref=e247]:
        - generic [ref=e248]:
          - generic [ref=e249]:
            - generic "New Static PAT" [ref=e250]:
              - generic [ref=e251]: 
              - generic [ref=e252]: New Static PAT
            - generic:
              - generic: 
          - generic [ref=e253]:
            - generic "New Dynamic PAT" [ref=e254]:
              - generic [ref=e255]: 
              - generic [ref=e256]: New Dynamic PAT
            - generic:
              - generic: 
        - button "Delete" [ref=e259] [cursor=pointer]
        - generic [ref=e261]:
          - dialog [ref=e262]:
            - generic [ref=e263]:
              - generic [ref=e264]:
                - button [ref=e265] [cursor=pointer]: ×
                - heading [level=6] [ref=e266]:
                  - generic [ref=e267]: 
                  - text: Create PAT Rule
              - generic [ref=e268]:
                - listitem [ref=e269]: Please enter failed Upper PAT Hard Bin number.
                - listitem [ref=e270]: Please enter failed Upper PAT Soft Bin number.
              - generic [ref=e272]:
                - list [ref=e274]:
                  - listitem [ref=e275]:
                    - link [ref=e276] [cursor=pointer]:
                      - /url: "#general"
                      - text: General
                  - listitem [ref=e277]:
                    - link [ref=e278] [cursor=pointer]:
                      - /url: "#parameter"
                      - text: Parameter
                  - listitem [ref=e279]:
                    - link [ref=e280]:
                      - /url: "#initial-limit"
                      - text: Static Limits
                      - generic [ref=e281]: 
                  - listitem [ref=e282]:
                    - link [ref=e283] [cursor=pointer]:
                      - /url: "#misc"
                      - text: Email Notification
                - generic [ref=e286]:
                  - table [ref=e289]:
                    - rowgroup [ref=e290]:
                      - row [ref=e291]:
                        - columnheader [ref=e292]: Initial Static PAT Setup
                      - row [ref=e293]:
                        - cell [ref=e294]:
                          - text: "Low Seed Limit:"
                          - textbox [ref=e295]: "0.6543175185185185"
                          - text: "High Seed Limit:"
                          - textbox [ref=e296]: "0.6578404814814814"
                          - button [ref=e297] [cursor=pointer]: Calculate Seed
                          - generic [ref=e298]: "Actual Low Limit : 0.652556"
                          - generic [ref=e299]: "Actual High Limit : 0.659602"
                  - table [ref=e302]:
                    - rowgroup [ref=e303]:
                      - row [ref=e304]:
                        - columnheader [ref=e305]: "Re-Calculate Static Limits After:"
                      - row [ref=e306]:
                        - cell [ref=e307]:
                          - radio [disabled] [ref=e308]
                          - text: "After Every:"
                          - textbox [disabled] [ref=e309]
                          - text: Lots
                          - generic [ref=e310]:
                            - radio [checked] [disabled] [ref=e311]
                            - text: "After Every:"
                            - textbox [disabled] [ref=e312]: "7"
                            - combobox [disabled] [ref=e313]
                  - generic [ref=e314]:
                    - text: "Value of K:"
                    - textbox [ref=e315]: "2"
                    - text: "(Robust Mean +/- K * Robust Sigma) PAT Limit to Apply:"
                    - combobox [ref=e316] [cursor=pointer]
                  - table [ref=e317]:
                    - rowgroup [ref=e318]:
                      - row [ref=e319]:
                        - columnheader [ref=e320]: PAT Bin Details
                      - row [ref=e321]:
                        - cell [ref=e322]:
                          - generic [ref=e323]:
                            - text: "For Lower PAT Limit:"
                            - generic [ref=e324]:
                              - generic [ref=e325]:
                                - generic [ref=e326]: "Hard Bin Number:"
                                - textbox [ref=e327]: "61"
                                - generic [ref=e330]: "Hard Bin Name:"
                                - textbox [ref=e331]: PAT_LOW
                                - generic [ref=e332]: "Hard Bin Map:"
                                - combobox [disabled] [ref=e333]
                                - generic [ref=e334]: "Hard Bin Color:"
                                - textbox [disabled] [ref=e335]
                              - generic [ref=e336]:
                                - generic [ref=e337]: "Soft Bin Number:"
                                - textbox [ref=e338]: "61"
                                - generic [ref=e341]: "Soft Bin Name:"
                                - textbox [ref=e342]: PAT_LOW
                                - generic [ref=e343]: "Soft Bin Map:"
                                - combobox [disabled] [ref=e344]
                                - generic [ref=e345]: "Soft Bin Color:"
                                - textbox [disabled] [ref=e346]
                            - generic [ref=e348]:
                              - generic [ref=e349]: "Bin Flag:"
                              - combobox [ref=e350] [cursor=pointer]
                      - row [ref=e351]:
                        - cell [ref=e352]:
                          - generic [ref=e353]:
                            - text: "For Upper PAT Limit:"
                            - generic [ref=e354]:
                              - generic [ref=e355]:
                                - generic [ref=e356]: "Hard Bin Number:"
                                - textbox [ref=e357]
                                - generic [ref=e360]: "Hard Bin Name:"
                                - textbox [ref=e361]
                                - generic [ref=e362]: "Hard Bin Map:"
                                - combobox [disabled] [ref=e363]
                                - generic [ref=e364]: "Hard Bin Color:"
                                - textbox [disabled] [ref=e365]
                              - generic [ref=e366]:
                                - generic [ref=e367]: "Soft Bin Number:"
                                - textbox [ref=e368]
                                - generic [ref=e371]: "Soft Bin Name:"
                                - textbox [ref=e372]
                                - generic [ref=e373]: "Soft Bin Map:"
                                - combobox [disabled] [ref=e374]
                                - generic [ref=e375]: "Soft Bin Color:"
                                - textbox [disabled] [ref=e376]
                            - generic [ref=e378]:
                              - generic [ref=e379]: "Bin Flag:"
                              - combobox [ref=e380] [cursor=pointer]
              - generic [ref=e381]:
                - button [active] [ref=e382] [cursor=pointer]: Save
                - button [ref=e383] [cursor=pointer]: Cancel
          - text: 
          - generic "Confirmation"
        - generic "Confirmation Required"
        - generic [ref=e387]:
          - generic [ref=e388]:
            - generic [ref=e389]:
              - link [ref=e390] [cursor=pointer]:
                - /url: javascript:void(0)
              - generic [ref=e392]: PAT Rules
            - grid "PAT Rules Edit Copy Rule Name Version Rule Type PAT Distribution Rule Description Facility Work Center Device Test Program Test Number Test Name PAT Limit to Apply Last Edit Date/Time Owner Name Owner Email Delete PAT-REG-CX-STATIC-TP-COPY Static Default copy of static TP CUSTOMER X WAFER SORT 4670 PREBAKE 800 Contact_Test tdat_clk 49 Lower PAT Limit PAT-REG-CX-STATIC-TP Static Default PAT regression static Test Program rule CUSTOMER X WAFER SORT 4670 PREBAKE 800 Contact_Test tdat_clk 49 Both (Lower & Upper) PAT Limits PAT Regression pat.regression@example.com Columns Page 1 of 1 105 View 1 - 2 of 2" [ref=e395]:
              - rowgroup [ref=e396]:
                - rowheader "Edit Copy Rule Name Version Rule Type PAT Distribution Rule Description Facility Work Center Device Test Program Test Number Test Name PAT Limit to Apply Last Edit Date/Time Owner Name Owner Email Delete" [ref=e397]:
                  - columnheader [ref=e398]:
                    - checkbox [ref=e400] [cursor=pointer]
                  - columnheader "Edit" [ref=e401]:
                    - generic [ref=e403] [cursor=pointer]: Edit
                  - columnheader "Copy" [ref=e404]:
                    - generic [ref=e406] [cursor=pointer]: Copy
                  - columnheader "Rule Name" [ref=e407]:
                    - generic [ref=e409] [cursor=pointer]: Rule Name
                  - columnheader "Version" [ref=e412]:
                    - generic [ref=e414] [cursor=pointer]: Version
                  - columnheader "Rule Type" [ref=e417]:
                    - generic [ref=e419] [cursor=pointer]: Rule Type
                  - columnheader "PAT Distribution" [ref=e422]:
                    - generic [ref=e424] [cursor=pointer]: PAT Distribution
                  - columnheader "Rule Description" [ref=e427]:
                    - generic [ref=e429] [cursor=pointer]: Rule Description
                  - columnheader "Facility" [ref=e432]:
                    - generic [ref=e434] [cursor=pointer]: Facility
                  - columnheader "Work Center" [ref=e437]:
                    - generic [ref=e439] [cursor=pointer]: Work Center
                  - columnheader "Device" [ref=e442]:
                    - generic [ref=e444] [cursor=pointer]: Device
                  - columnheader "Test Program" [ref=e447]:
                    - generic [ref=e449] [cursor=pointer]: Test Program
                  - columnheader "Test Number" [ref=e452]:
                    - generic [ref=e454] [cursor=pointer]: Test Number
                  - columnheader "Test Name" [ref=e457]:
                    - generic [ref=e459] [cursor=pointer]: Test Name
                  - columnheader "PAT Limit to Apply" [ref=e462]:
                    - generic [ref=e464] [cursor=pointer]: PAT Limit to Apply
                  - columnheader "Last Edit Date/Time" [ref=e467]:
                    - generic [ref=e469] [cursor=pointer]: Last Edit Date/Time
                  - columnheader "Owner Name" [ref=e472]:
                    - generic [ref=e474] [cursor=pointer]: Owner Name
                  - columnheader "Owner Email" [ref=e477]:
                    - generic [ref=e479] [cursor=pointer]: Owner Email
                  - columnheader "Delete" [ref=e482]:
                    - generic [ref=e484] [cursor=pointer]: Delete
                - rowheader [ref=e485]:
                  - columnheader [ref=e486]
                  - columnheader [ref=e488]
                  - columnheader [ref=e490]
                  - columnheader [ref=e492]:
                    - table [ref=e494]:
                      - rowgroup [ref=e495]:
                        - row [ref=e496]:
                          - cell [ref=e497]:
                            - textbox [ref=e498]
                  - columnheader [ref=e499]:
                    - table [ref=e501]:
                      - rowgroup [ref=e502]:
                        - row [ref=e503]:
                          - cell [ref=e504]:
                            - textbox [ref=e505]
                  - columnheader [ref=e506]:
                    - table [ref=e508]:
                      - rowgroup [ref=e509]:
                        - row [ref=e510]:
                          - cell [ref=e511]:
                            - textbox [ref=e512]
                  - columnheader [ref=e513]:
                    - table [ref=e515]:
                      - rowgroup [ref=e516]:
                        - row [ref=e517]:
                          - cell [ref=e518]:
                            - textbox [ref=e519]
                  - columnheader [ref=e520]:
                    - table [ref=e522]:
                      - rowgroup [ref=e523]:
                        - row [ref=e524]:
                          - cell [ref=e525]:
                            - textbox [ref=e526]
                  - columnheader [ref=e527]:
                    - table [ref=e529]:
                      - rowgroup [ref=e530]:
                        - row [ref=e531]:
                          - cell [ref=e532]:
                            - textbox [ref=e533]
                  - columnheader [ref=e534]:
                    - table [ref=e536]:
                      - rowgroup [ref=e537]:
                        - row [ref=e538]:
                          - cell [ref=e539]:
                            - textbox [ref=e540]
                  - columnheader [ref=e541]:
                    - table [ref=e543]:
                      - rowgroup [ref=e544]:
                        - row [ref=e545]:
                          - cell [ref=e546]:
                            - textbox [ref=e547]
                  - columnheader [ref=e548]:
                    - table [ref=e550]:
                      - rowgroup [ref=e551]:
                        - row [ref=e552]:
                          - cell [ref=e553]:
                            - textbox [ref=e554]
                  - columnheader [ref=e555]:
                    - table [ref=e557]:
                      - rowgroup [ref=e558]:
                        - row [ref=e559]:
                          - cell [ref=e560]:
                            - textbox [ref=e561]
                  - columnheader [ref=e562]:
                    - table [ref=e564]:
                      - rowgroup [ref=e565]:
                        - row [ref=e566]:
                          - cell [ref=e567]:
                            - textbox [ref=e568]
                  - columnheader [ref=e569]:
                    - table [ref=e571]:
                      - rowgroup [ref=e572]:
                        - row [ref=e573]:
                          - cell [ref=e574]:
                            - textbox [ref=e575]
                  - columnheader [ref=e576]:
                    - table [ref=e578]:
                      - rowgroup [ref=e579]:
                        - row [ref=e580]:
                          - cell [ref=e581]:
                            - textbox [ref=e582]
                  - columnheader [ref=e583]:
                    - table [ref=e585]:
                      - rowgroup [ref=e586]:
                        - row [ref=e587]:
                          - cell [ref=e588]:
                            - textbox [ref=e589]
                  - columnheader [ref=e590]:
                    - table [ref=e592]:
                      - rowgroup [ref=e593]:
                        - row [ref=e594]:
                          - cell [ref=e595]:
                            - textbox [ref=e596]
                  - columnheader [ref=e597]
            - grid "PAT Rules Edit Copy Rule Name Version Rule Type PAT Distribution Rule Description Facility Work Center Device Test Program Test Number Test Name PAT Limit to Apply Last Edit Date/Time Owner Name Owner Email Delete PAT-REG-CX-STATIC-TP-COPY Static Default copy of static TP CUSTOMER X WAFER SORT 4670 PREBAKE 800 Contact_Test tdat_clk 49 Lower PAT Limit PAT-REG-CX-STATIC-TP Static Default PAT regression static Test Program rule CUSTOMER X WAFER SORT 4670 PREBAKE 800 Contact_Test tdat_clk 49 Both (Lower & Upper) PAT Limits PAT Regression pat.regression@example.com Columns Page 1 of 1 105 View 1 - 2 of 2" [ref=e601]:
              - rowgroup [ref=e602]:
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
                - row "PAT-REG-CX-STATIC-TP-COPY Static Default copy of static TP CUSTOMER X WAFER SORT 4670 PREBAKE 800 Contact_Test tdat_clk 49 Lower PAT Limit" [selected] [ref=e603]:
                  - gridcell [ref=e604]:
                    - checkbox [checked] [ref=e605] [cursor=pointer]
                  - gridcell [ref=e606]:
                    - button "Edit PAT Rule" [ref=e607] [cursor=pointer]
                  - gridcell [ref=e609]:
                    - button "Copy PAT Rule" [ref=e610] [cursor=pointer]
                  - gridcell "PAT-REG-CX-STATIC-TP-COPY" [ref=e612]
                  - gridcell [ref=e613]
                  - gridcell "Static" [ref=e614]
                  - gridcell "Default" [ref=e615]
                  - gridcell "copy of static TP" [ref=e616]
                  - gridcell "CUSTOMER X" [ref=e617]
                  - gridcell "WAFER SORT" [ref=e618]
                  - gridcell "4670" [ref=e619]
                  - gridcell "PREBAKE" [ref=e620]
                  - gridcell "800" [ref=e621]
                  - gridcell "Contact_Test tdat_clk 49" [ref=e622]
                  - gridcell "Lower PAT Limit" [ref=e623]
                  - gridcell [ref=e624]
                  - gridcell [ref=e625]
                  - gridcell [ref=e626]
                  - gridcell [ref=e627]:
                    - button "Delete PAT Rule" [ref=e628] [cursor=pointer]
                - row "PAT-REG-CX-STATIC-TP Static Default PAT regression static Test Program rule CUSTOMER X WAFER SORT 4670 PREBAKE 800 Contact_Test tdat_clk 49 Both (Lower & Upper) PAT Limits PAT Regression pat.regression@example.com" [ref=e630]:
                  - gridcell [ref=e631]:
                    - checkbox [ref=e632] [cursor=pointer]
                  - gridcell [ref=e633]:
                    - button "Edit PAT Rule" [ref=e634] [cursor=pointer]
                  - gridcell [ref=e636]:
                    - button "Copy PAT Rule" [ref=e637] [cursor=pointer]
                  - gridcell "PAT-REG-CX-STATIC-TP" [ref=e639]
                  - gridcell [ref=e640]
                  - gridcell "Static" [ref=e641]
                  - gridcell "Default" [ref=e642]
                  - gridcell "PAT regression static Test Program rule" [ref=e643]
                  - gridcell "CUSTOMER X" [ref=e644]
                  - gridcell "WAFER SORT" [ref=e645]
                  - gridcell "4670" [ref=e646]
                  - gridcell "PREBAKE" [ref=e647]
                  - gridcell "800" [ref=e648]
                  - gridcell "Contact_Test tdat_clk 49" [ref=e649]
                  - gridcell "Both (Lower & Upper) PAT Limits" [ref=e650]
                  - gridcell [ref=e651]
                  - gridcell "PAT Regression" [ref=e652]
                  - gridcell "pat.regression@example.com" [ref=e653]
                  - gridcell [ref=e654]:
                    - button "Delete PAT Rule" [ref=e655] [cursor=pointer]
          - group [ref=e658]:
            - row "Columns Page 1 of 1 105 View 1 - 2 of 2" [ref=e659]:
              - rowgroup [ref=e660]:
                - row "Columns Page 1 of 1 105 View 1 - 2 of 2" [ref=e661]:
                  - cell "Columns" [ref=e662]:
                    - table [ref=e663]:
                      - rowgroup [ref=e664]:
                        - row "Columns" [ref=e665]:
                          - cell "Columns" [ref=e666] [cursor=pointer]:
                            - generic [ref=e667]: Columns
                  - cell "Page 1 of 1 105" [ref=e669]:
                    - table [ref=e670]:
                      - rowgroup [ref=e671]:
                        - row "Page 1 of 1 105" [ref=e672]:
                          - cell [ref=e673]
                          - cell [ref=e675]
                          - cell [ref=e677]
                          - cell "Page 1 of 1" [ref=e679]:
                            - text: Page
                            - textbox [ref=e680]: "1"
                            - text: of 1
                          - cell [ref=e681]
                          - cell [ref=e683]
                          - cell [ref=e685]
                          - cell "105" [ref=e687]:
                            - listbox [ref=e688] [cursor=pointer]:
                              - option "15"
                              - option "30"
                              - option "45"
                              - option "60"
                              - option "75"
                              - option "90"
                              - option "105" [selected]
                  - cell "View 1 - 2 of 2" [ref=e689]:
                    - generic [ref=e690]: View 1 - 2 of 2
  - generic [ref=e693]:
    - text: "Copyright © 2026 yieldWerx Technologies, Inc. All rights reserved. Page Load Time: 124 ms, 0.124 sec"
    - generic [ref=e694]: Version 4.2.27.22022
  - text:  
```

# Test source

```ts
  6   | import { credentialsFor } from '@core/config';
  7   | import { count } from '@core/db';
  8   | import { pollFor } from '@core/waits';
  9   | import { expect, Given, Then, When } from './fixtures';
  10  | import { need } from './support';
  11  | 
  12  | Given('the user is logged in to yieldWerx Web', async ({ page, loginPage, config }) => {
  13  |   await page.goto('/');
  14  |   if (new URL(page.url()).pathname.toLowerCase().startsWith('/account/login')) {
  15  |     await loginPage.signIn(credentialsFor(config, 'qa'));
  16  |   }
  17  |   await expect(page).not.toHaveURL(/\/Account\/Login/i);
  18  | });
  19  | 
  20  | When('the user opens {string} > {string} > {string}', async ({ sideMenu, rulesPage, policiesPage, zonesPage, manualPatPage, automatePage, dashboardPage }, section: string, group: string, item: string) => {
  21  |   await sideMenu.open(section, group, item);
  22  |   const ready: Record<string, () => Promise<void>> = {
  23  |     'PAT Rules': () => rulesPage.waitForReady(),
  24  |     'PAT Policies': () => policiesPage.waitForReady(),
  25  |     'PAT Radial Zones': () => zonesPage.waitForReady(),
  26  |     'Manual PAT': () => manualPatPage.waitForReady(),
  27  |     'Automate Business Rules': () => automatePage.waitForReady(),
  28  |     'PAT Dashboard': () => dashboardPage.waitForReady(),
  29  |   };
  30  |   await ready[item]?.();
  31  | });
  32  | 
  33  | // ---------------------------------------------------------------- recorded counts
  34  | 
  35  | const TABLES = {
  36  |   PAT_RulesDetails: 'from PAT_RulesDetails',
  37  |   PAT_Radial_Zones: 'from PAT_Radial_Zones',
  38  |   PAT_Policies: 'from PAT_Policies',
  39  |   PAT_AutomateBusinessRules: 'from PAT_AutomateBusinessRules',
  40  | } as const;
  41  | 
  42  | Given(/^the count of (PAT_RulesDetails|PAT_Radial_Zones|PAT_Policies|PAT_AutomateBusinessRules) rows is recorded$/, async ({ scenarioState }, table: keyof typeof TABLES) => {
  43  |   scenarioState.set(`count:${table}`, count(TABLES[table]));
  44  | });
  45  | 
  46  | Then(/^the count of (PAT_RulesDetails|PAT_Radial_Zones|PAT_Policies|PAT_AutomateBusinessRules) rows is unchanged$/, async ({ scenarioState }, table: keyof typeof TABLES) => {
  47  |   const before = need<number>(scenarioState, `count:${table}`);
  48  |   expect(count(TABLES[table]), `${table} row count`).toBe(before);
  49  | });
  50  | 
  51  | Given(/^the count of WAFER rows with Probing_Sequence (-?\d+) is recorded$/, async ({ scenarioState }, ps: string) => {
  52  |   scenarioState.set(`count:WAFER:${ps}`, count(`from WAFER where Probing_Sequence=${Number(ps)}`));
  53  |   scenarioState.set('recordedAt', new Date());
  54  | });
  55  | 
  56  | Then(/^the count of WAFER rows with Probing_Sequence (-?\d+) is unchanged$/, async ({ scenarioState }, ps: string) => {
  57  |   const before = need<number>(scenarioState, `count:WAFER:${ps}`);
  58  |   expect(count(`from WAFER where Probing_Sequence=${Number(ps)}`), `WAFER rows with Probing_Sequence ${ps}`).toBe(before);
  59  | });
  60  | 
  61  | // ---------------------------------------------------------------- generic clicks
  62  | 
  63  | When('the user clicks {string}', async ({ page, rulesPage, policiesPage, zonesPage, resultPage, automatePage, scenarioState }, caption: string) => {
  64  |   const path = new URL(page.url()).pathname.toLowerCase();
  65  |   switch (caption) {
  66  |     case 'New Static PAT':
  67  |       return rulesPage.openNew('static');
  68  |     case 'New Dynamic PAT':
  69  |       return rulesPage.openNew('dynamic');
  70  |     case 'New Policy':
  71  |       return policiesPage.openNew();
  72  |     case 'New PAT Radial Zone':
  73  |       return zonesPage.openNew();
  74  |     case 'Create Automate Business Policy Rule':
  75  |       return automatePage.openCreate();
  76  |     case 'Apply':
  77  |       return zonesPage.apply();
  78  |     case 'Clear Filter':
  79  |       await zonesPage.clearFilterButton.click();
  80  |       await pollFor(async () => ((await zonesPage.grid.filterInput('zoneName').inputValue()) === '' ? true : undefined), {
  81  |         timeout: 15_000,
  82  |         message: 'filters cleared',
  83  |       }).catch(() => undefined);
  84  |       return zonesPage.waitForReady();
  85  |     case 'EXECUTE':
  86  |       return resultPage.execute();
  87  |     case 'Down Grade / Scrape Die':
  88  |       await resultPage.downGradeButton.click();
  89  |       return;
  90  |     case 'Export': {
  91  |       await expect(resultPage.exportButton, '"Export" button on the Manual PAT result page').toHaveCount(1);
  92  |       const downloads: string[] = [];
  93  |       page.on('download', (d) => downloads.push(d.suggestedFilename()));
  94  |       await resultPage.exportButton.click();
  95  |       await pollFor(async () => (downloads.length ? true : undefined), { timeout: 60_000, message: 'chart downloads' });
  96  |       scenarioState.set('downloads', downloads);
  97  |       return;
  98  |     }
  99  |     case 'Save':
  100 |       if (path.startsWith('/rules')) {
  101 |         await rulesPage.dialog.saveButton.click();
  102 |         // Saving a dynamic rule was observed to take over a minute before the dialog closes.
  103 |         const closed = await rulesPage.dialog.waitClosed(90_000);
  104 |         if (!closed) {
  105 |           const msgs = await rulesPage.dialog.validationMessages().allInnerTexts();
> 106 |           throw new Error(`Create PAT Rule did not close after Save; messages: ${msgs.join(' | ') || '(none)'}`);
      |                 ^ Error: Create PAT Rule did not close after Save; messages: Please enter failed Upper PAT Hard Bin number. | Please enter failed Upper PAT Soft Bin number.
  107 |         }
  108 |         await rulesPage.waitForReady();
  109 |         return;
  110 |       }
  111 |       if (path.startsWith('/policies')) {
  112 |         await policiesPage.dialog.saveButton.click();
  113 |         const closed = await policiesPage.dialog.waitClosed(90_000);
  114 |         if (!closed) throw new Error(`Create Policy did not close after Save: ${await policiesPage.dialogs.visibleToastTexts()}`);
  115 |         await policiesPage.waitForReady();
  116 |         return;
  117 |       }
  118 |       if (path.startsWith('/pat/patradialzones')) {
  119 |         scenarioState.set('zoneInfo', await zonesPage.saveAndReadInfo());
  120 |         return;
  121 |       }
  122 |       if (path.startsWith('/automatebusinessrules')) {
  123 |         const toast = await automatePage.save();
  124 |         scenarioState.set('toast', toast);
  125 |         expect(toast, 'Create Automate Business Policy Rule save toast').toMatch(/success/i);
  126 |         return;
  127 |       }
  128 |       throw new Error(`No "Save" handler for ${path}`);
  129 |     case 'Yes':
  130 |     case 'No':
  131 |     case 'Cancel':
  132 |       if (path.startsWith('/pat/patradialzones')) {
  133 |         await zonesPage.dialogs.button(caption).click();
  134 |         if (caption === 'Yes') {
  135 |           const info = zonesPage.dialogs.dialog(/Information/);
  136 |           await info.waitFor({ state: 'visible', timeout: 30_000 });
  137 |           scenarioState.set('zoneInfo', ((await info.textContent()) ?? '').replace(/\s+/g, ' ').trim());
  138 |         }
  139 |         return;
  140 |       }
  141 |       if (path.startsWith('/automatebusinessrules')) {
  142 |         const handler = scenarioState.get('onConfirm') as ((c: string) => Promise<void>) | undefined;
  143 |         if (!handler) throw new Error(`"${caption}" clicked with no pending Automate Business Rules confirmation`);
  144 |         return handler(caption);
  145 |       }
  146 |       throw new Error(`No "${caption}" handler for ${path}`);
  147 |     default:
  148 |       throw new Error(`No handler for clicking "${caption}" on ${path}`);
  149 |   }
  150 | });
  151 | 
```