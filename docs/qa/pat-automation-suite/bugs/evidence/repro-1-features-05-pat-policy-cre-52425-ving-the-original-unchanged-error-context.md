# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: features\05-pat-policy-creation.feature.spec.js >> PAT Policy creation, copy and edit — Test Program and Device level, static and dynamic >> TC-PAT-REG-021 - Verify that copying a PAT Policy saves a new policy with changed rules and Multi Site, leaving the original unchanged
- Location: .features-gen\features\05-pat-policy-creation.feature.spec.js:134:7

# Error details

```
TimeoutError: locator.waitFor: Timeout 30000ms exceeded.
Call log:
  - waiting for getByTestId('GetStaticRuleGrid').locator('tr.jqgrow').filter({ has: getByRole('gridcell', { name: 'PAT-REG-CX-STATIC-TP-COPY', exact: true, includeHidden: true }) }).first() to be visible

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
        - heading " Policies" [level=3] [ref=e244]:
          - generic [ref=e245]: 
          - text: Policies
        - heading "yieldWerx Policies" [level=5] [ref=e246]
      - generic [ref=e247]:
        - generic [ref=e249]:
          - generic "New PAT Policy" [ref=e250]:
            - generic [ref=e251]: 
            - generic [ref=e252]: New Policy
          - generic:
            - generic: 
        - button "Delete" [ref=e255] [cursor=pointer]
        - generic "Confirmation Required"
        - generic [ref=e258]:
          - generic [ref=e259]:
            - generic [ref=e260]:
              - link [ref=e261] [cursor=pointer]:
                - /url: javascript:void(0)
              - generic [ref=e263]: Policies
            - grid "Policies Edit Copy Policy Name Type Facility Work Center Device Test Program No. of Dies to Recalculate Limits Automated Delete PAT-REG-CX-POL-STATIC-TP T.P CUSTOMER X WAFER SORT 4670 PREBAKE 100 No Columns Page 1 of 1 105 View 1 - 1 of 1" [ref=e266]:
              - rowgroup [ref=e267]:
                - rowheader "Edit Copy Policy Name Type Facility Work Center Device Test Program No. of Dies to Recalculate Limits Automated Delete" [ref=e268]:
                  - columnheader [ref=e269]:
                    - checkbox [ref=e271] [cursor=pointer]
                  - columnheader "Edit" [ref=e272]:
                    - generic [ref=e274] [cursor=pointer]: Edit
                  - columnheader "Copy" [ref=e275]:
                    - generic [ref=e277] [cursor=pointer]: Copy
                  - columnheader "Policy Name" [ref=e278]:
                    - generic [ref=e280] [cursor=pointer]: Policy Name
                  - columnheader "Type" [ref=e281]:
                    - generic [ref=e283] [cursor=pointer]: Type
                  - columnheader "Facility" [ref=e284]:
                    - generic [ref=e286] [cursor=pointer]: Facility
                  - columnheader "Work Center" [ref=e287]:
                    - generic [ref=e289] [cursor=pointer]: Work Center
                  - columnheader "Device" [ref=e290]:
                    - generic [ref=e292] [cursor=pointer]: Device
                  - columnheader "Test Program" [ref=e293]:
                    - generic [ref=e295] [cursor=pointer]: Test Program
                  - columnheader "No. of Dies to Recalculate Limits" [ref=e296]:
                    - generic [ref=e298] [cursor=pointer]: No. of Dies to Recalculate Limits
                  - columnheader "Automated" [ref=e299]:
                    - generic [ref=e301] [cursor=pointer]: Automated
                  - columnheader "Delete" [ref=e302]:
                    - generic [ref=e304] [cursor=pointer]: Delete
                - rowheader [ref=e305]:
                  - columnheader [ref=e306]
                  - columnheader [ref=e308]
                  - columnheader [ref=e310]
                  - columnheader [ref=e312]:
                    - table [ref=e314]:
                      - rowgroup [ref=e315]:
                        - row [ref=e316]:
                          - cell [ref=e317]:
                            - textbox [ref=e318]
                  - columnheader [ref=e319]:
                    - table [ref=e321]:
                      - rowgroup [ref=e322]:
                        - row [ref=e323]:
                          - cell [ref=e324]:
                            - textbox [ref=e325]
                  - columnheader [ref=e326]:
                    - table [ref=e328]:
                      - rowgroup [ref=e329]:
                        - row [ref=e330]:
                          - cell [ref=e331]:
                            - textbox [ref=e332]
                  - columnheader [ref=e333]:
                    - table [ref=e335]:
                      - rowgroup [ref=e336]:
                        - row [ref=e337]:
                          - cell [ref=e338]:
                            - textbox [ref=e339]
                  - columnheader [ref=e340]:
                    - table [ref=e342]:
                      - rowgroup [ref=e343]:
                        - row [ref=e344]:
                          - cell [ref=e345]:
                            - textbox [ref=e346]
                  - columnheader [ref=e347]:
                    - table [ref=e349]:
                      - rowgroup [ref=e350]:
                        - row [ref=e351]:
                          - cell [ref=e352]:
                            - textbox [ref=e353]
                  - columnheader [ref=e354]:
                    - table [ref=e356]:
                      - rowgroup [ref=e357]:
                        - row [ref=e358]:
                          - cell [ref=e359]:
                            - textbox [ref=e360]
                  - columnheader [ref=e361]:
                    - table [ref=e363]:
                      - rowgroup [ref=e364]:
                        - row [ref=e365]:
                          - cell [ref=e366]:
                            - textbox [ref=e367]
                  - columnheader [ref=e368]
            - grid "Policies Edit Copy Policy Name Type Facility Work Center Device Test Program No. of Dies to Recalculate Limits Automated Delete PAT-REG-CX-POL-STATIC-TP T.P CUSTOMER X WAFER SORT 4670 PREBAKE 100 No Columns Page 1 of 1 105 View 1 - 1 of 1" [ref=e372]:
              - rowgroup [ref=e373]:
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
                - row "PAT-REG-CX-POL-STATIC-TP T.P CUSTOMER X WAFER SORT 4670 PREBAKE 100 No" [selected] [ref=e374]:
                  - gridcell [ref=e375]:
                    - checkbox [checked] [ref=e376] [cursor=pointer]
                  - gridcell [ref=e377]:
                    - button "Edit PAT Policy" [ref=e378] [cursor=pointer]
                  - gridcell [ref=e380]:
                    - button "Copy PAT Policy" [ref=e381] [cursor=pointer]
                  - gridcell "PAT-REG-CX-POL-STATIC-TP" [ref=e383]
                  - gridcell "T.P" [ref=e384]
                  - gridcell "CUSTOMER X" [ref=e385]
                  - gridcell "WAFER SORT" [ref=e386]
                  - gridcell "4670" [ref=e387]
                  - gridcell "PREBAKE" [ref=e388]
                  - gridcell "100" [ref=e389]
                  - gridcell "No" [ref=e390]
                  - gridcell [ref=e391]:
                    - button "Delete PAT Policy" [ref=e392] [cursor=pointer]
          - group [ref=e395]:
            - row "Columns Page 1 of 1 105 View 1 - 1 of 1" [ref=e396]:
              - rowgroup [ref=e397]:
                - row "Columns Page 1 of 1 105 View 1 - 1 of 1" [ref=e398]:
                  - cell "Columns" [ref=e399]:
                    - table [ref=e400]:
                      - rowgroup [ref=e401]:
                        - row "Columns" [ref=e402]:
                          - cell "Columns" [ref=e403] [cursor=pointer]:
                            - generic [ref=e404]: Columns
                  - cell "Page 1 of 1 105" [ref=e406]:
                    - table [ref=e407]:
                      - rowgroup [ref=e408]:
                        - row "Page 1 of 1 105" [ref=e409]:
                          - cell [ref=e410]
                          - cell [ref=e412]
                          - cell [ref=e414]
                          - cell "Page 1 of 1" [ref=e416]:
                            - text: Page
                            - textbox [ref=e417]: "1"
                            - text: of 1
                          - cell [ref=e418]
                          - cell [ref=e420]
                          - cell [ref=e422]
                          - cell "105" [ref=e424]:
                            - listbox [ref=e425] [cursor=pointer]:
                              - option "15"
                              - option "30"
                              - option "45"
                              - option "60"
                              - option "75"
                              - option "90"
                              - option "105" [selected]
                  - cell "View 1 - 1 of 1" [ref=e426]:
                    - generic [ref=e427]: View 1 - 1 of 1
        - dialog [ref=e430]:
          - generic [ref=e431]:
            - generic [ref=e432]:
              - button [ref=e433] [cursor=pointer]: ×
              - heading [level=6] [ref=e434]:
                - generic [ref=e435]: 
                - text: Create Policy
              - generic [ref=e436]:
                - generic [ref=e437]:
                  - text: Policy Name
                  - generic [ref=e438]: "*"
                  - textbox [active] [ref=e439]: PAT-REG-CX-POL-COPY
                - generic [ref=e440]:
                  - text: Type
                  - combobox [ref=e441] [cursor=pointer]
                - generic [ref=e442]:
                  - text: Facilities
                  - combobox [ref=e443] [cursor=pointer]
                - generic [ref=e444]:
                  - text: Work Centers
                  - combobox [ref=e445] [cursor=pointer]
                - generic [ref=e446]:
                  - text: Devices
                  - combobox [ref=e447] [cursor=pointer]
                - generic [ref=e448]:
                  - text: Test Programs
                  - combobox [ref=e449] [cursor=pointer]
                - generic [ref=e450]:
                  - text: Bin Type
                  - combobox [ref=e451] [cursor=pointer]
                - generic [ref=e452]:
                  - text: Rule Type
                  - combobox [ref=e453] [cursor=pointer]
                - generic [ref=e454]:
                  - text: On Policy Execution
                  - generic [ref=e455]:
                    - radio [checked] [ref=e456] [cursor=pointer]
                    - text: Match Test Name & Test Number
                    - radio [ref=e457] [cursor=pointer]
                    - text: Match Test Name Only
                    - radio [ref=e458] [cursor=pointer]
                    - text: Match Test Number Only
            - generic [ref=e459]:
              - generic [ref=e460]:
                - list [ref=e462]:
                  - listitem [ref=e463]:
                    - link [ref=e464]:
                      - /url: "#static-rule"
                      - text: PAT Rules
                - generic [ref=e471]:
                  - grid [ref=e474]:
                    - rowgroup [ref=e475]:
                      - rowheader [ref=e476]:
                        - columnheader [ref=e477]:
                          - checkbox [checked] [ref=e479] [cursor=pointer]
                        - columnheader [ref=e480]:
                          - generic [ref=e482] [cursor=pointer]: Order Sequence
                        - columnheader [ref=e483]:
                          - generic [ref=e485] [cursor=pointer]: Rule Name
                        - columnheader [ref=e486]:
                          - generic [ref=e488] [cursor=pointer]: PAT Distribution
                        - columnheader [ref=e489]:
                          - generic [ref=e491] [cursor=pointer]: Device
                        - columnheader [ref=e492]:
                          - generic [ref=e494] [cursor=pointer]: Test Program
                        - columnheader [ref=e495]:
                          - generic [ref=e497] [cursor=pointer]: Test Number
                        - columnheader [ref=e498]:
                          - generic [ref=e500] [cursor=pointer]: Test Name
                        - columnheader [ref=e501]:
                          - generic [ref=e503] [cursor=pointer]: PAT Limit to Apply
                        - columnheader [ref=e504]:
                          - generic [ref=e506] [cursor=pointer]: Is Zonal PAT
                  - grid [ref=e509]:
                    - rowgroup [ref=e510]:
                      - row [selected] [ref=e511]:
                        - gridcell [ref=e512]:
                          - checkbox [checked] [ref=e513] [cursor=pointer]
                        - gridcell [ref=e514]:
                          - textbox [ref=e515]: "0"
                        - gridcell [ref=e516]: PAT-REG-CX-STATIC-TP
                        - gridcell [ref=e517]: Default
                        - gridcell [ref=e518]: "4670"
                        - gridcell [ref=e519]: PREBAKE
                        - gridcell [ref=e520]: "800"
                        - gridcell [ref=e521]: Contact_Test tdat_clk 49
                        - gridcell [ref=e522]: Both (Lower & Upper) PAT Limits
                        - gridcell [ref=e523]: "No"
              - generic [ref=e525]:
                - checkbox [ref=e526] [cursor=pointer]
                - text: Enable Bi-Modial Distribution
          - generic [ref=e527]:
            - button [ref=e528] [cursor=pointer]: Save
            - button [ref=e529] [cursor=pointer]: Cancel
  - generic [ref=e531]:
    - text: "Copyright © 2026 yieldWerx Technologies, Inc. All rights reserved. Page Load Time: 199 ms, 0.199 sec"
    - generic [ref=e532]: Version 4.2.27.22022
  - text:  
```

# Test source

```ts
  58  |   get binType(): Locator {
  59  |     return this.byTestId('bintype');
  60  |   }
  61  |   get ruleType(): Locator {
  62  |     return this.byTestId('ruletype');
  63  |   }
  64  |   onExecution(option: OnPolicyExecution): Locator {
  65  |     return this.byTestId(ON_POLICY_EXECUTION[option]);
  66  |   }
  67  |   get multiSite(): Locator {
  68  |     return this.byTestId('IsMultiSiteLimitCalculation');
  69  |   }
  70  |   get saveButton(): Locator {
  71  |     return this.byTestId('button-save');
  72  |   }
  73  |   get cancelButton(): Locator {
  74  |     return this.byTestId('cancel-btn');
  75  |   }
  76  | 
  77  |   async selectedText(select: Locator): Promise<string> {
  78  |     return select.evaluate((s) => {
  79  |       const el = s as HTMLSelectElement;
  80  |       return el.selectedIndex >= 0 ? (el.options[el.selectedIndex]?.text ?? '').trim() : '';
  81  |     });
  82  |   }
  83  | 
  84  |   /** Select an option and wait for the rule grid reload it triggers (if the value actually changes). */
  85  |   async selectAndReload(select: Locator, label: string): Promise<void> {
  86  |     if ((await this.selectedText(select)) === label) return;
  87  |     await afterResponse(this.page, '/Policies/GetStaicRulesForPolicy', () => select.selectOption({ label }), 60_000).catch(
  88  |       async () => undefined,
  89  |     );
  90  |     await waitForAjaxOverlayGone(this.page);
  91  |   }
  92  | 
  93  |   /** Waits until a select offers `label` (cascades fill lists asynchronously). */
  94  |   async waitForOption(select: Locator, label: string): Promise<void> {
  95  |     await pollFor(
  96  |       async () =>
  97  |         (await select.evaluate((s, l) => [...(s as HTMLSelectElement).options].some((o) => o.text.trim() === l), label)) ? true : undefined,
  98  |       { timeout: 30_000, message: `option "${label}"` },
  99  |     );
  100 |   }
  101 | 
  102 |   async selectScope(level: 'Test Program' | 'Device', facility: string, workCenter: string, device: string, testProgram?: string): Promise<void> {
  103 |     await this.waitForOption(this.type, level);
  104 |     await this.selectAndReload(this.type, level);
  105 |     await this.waitForOption(this.facility, facility);
  106 |     await this.selectAndReload(this.facility, facility);
  107 |     await this.waitForOption(this.workCenter, workCenter);
  108 |     await this.selectAndReload(this.workCenter, workCenter);
  109 |     await this.waitForOption(this.device, device);
  110 |     await this.selectAndReload(this.device, device);
  111 |     if (testProgram) {
  112 |       await this.waitForOption(this.testProgram, testProgram);
  113 |       await this.selectAndReload(this.testProgram, testProgram);
  114 |     }
  115 |   }
  116 | 
  117 |   /** Bin Type and Rule Type; the grid reload for the chosen rule type is awaited explicitly. */
  118 |   async selectBinAndRuleType(binType: string, ruleType: 'Static' | 'Dynamic'): Promise<void> {
  119 |     await this.selectAndReload(this.binType, binType);
  120 |     const label = `${ruleType} Rule`;
  121 |     const want = ruleType === 'Dynamic' ? 'isdynamic=True' : 'isdynamic=False';
  122 |     if ((await this.selectedText(this.ruleType)) === label) {
  123 |       // Re-select the other type and back so the visible grid is the one for this type.
  124 |       const other = ruleType === 'Dynamic' ? 'Static Rule' : 'Dynamic Rule';
  125 |       await this.selectAndReload(this.ruleType, other);
  126 |     }
  127 |     await afterResponse(this.page, (want === 'isdynamic=True' ? /GetStaicRulesForPolicy.*isdynamic=True/ : /GetStaicRulesForPolicy.*isdynamic=False/), () =>
  128 |       this.ruleType.selectOption({ label }),
  129 |     );
  130 |     await waitForAjaxOverlayGone(this.page);
  131 |   }
  132 | 
  133 |   ruleRow(rule: string): Locator {
  134 |     return this.rules.rowWith(rule).first();
  135 |   }
  136 | 
  137 |   async listedRules(): Promise<string[]> {
  138 |     const n = await this.rules.rowCount();
  139 |     const out: string[] = [];
  140 |     for (let i = 0; i < n; i++) {
  141 |       const row = this.rules.rows().nth(i);
  142 |       const cells = await row.getByRole('gridcell', { includeHidden: true }).evaluateAll((tds) =>
  143 |         tds.map((td) => ({ col: td.getAttribute('aria-describedby') ?? '', text: (td.textContent ?? '').trim() })),
  144 |       );
  145 |       const nameCell = cells.find((c) => /_(Rule_?Name|RuleName)$/i.test(c.col));
  146 |       if (nameCell) out.push(nameCell.text);
  147 |     }
  148 |     return out;
  149 |   }
  150 | 
  151 |   /** Whether the rule's Select checkbox is ticked. */
  152 |   async isRuleEnabled(rule: string): Promise<boolean> {
  153 |     return this.rules.rowCheckbox(this.ruleRow(rule)).isChecked();
  154 |   }
  155 | 
  156 |   async setRuleEnabled(rule: string, enabled: boolean): Promise<void> {
  157 |     const row = this.ruleRow(rule);
> 158 |     await row.waitFor({ state: 'visible', timeout: 30_000 });
      |               ^ TimeoutError: locator.waitFor: Timeout 30000ms exceeded.
  159 |     const cb = this.rules.rowCheckbox(row);
  160 |     if ((await cb.isChecked()) !== enabled) await cb.click();
  161 |     await pollFor(async () => ((await cb.isChecked()) === enabled ? true : undefined), { timeout: 5_000, message: `rule ${rule} enabled=${enabled}` });
  162 |   }
  163 | 
  164 |   async checkedOnExecution(): Promise<OnPolicyExecution | undefined> {
  165 |     for (const [label, id] of Object.entries(ON_POLICY_EXECUTION)) {
  166 |       if (await this.byTestId(id).isChecked()) return label as OnPolicyExecution;
  167 |     }
  168 |     return undefined;
  169 |   }
  170 | 
  171 |   /** Save; resolves once the dialog closes and the Policies grid reloads. */
  172 |   async saveAndWaitClosed(): Promise<void> {
  173 |     await afterResponse(this.page, '/Policies/Search', () => this.saveButton.click(), 60_000);
  174 |     await this.root.waitFor({ state: 'hidden', timeout: 30_000 });
  175 |   }
  176 | 
  177 |   async cancel(): Promise<void> {
  178 |     await this.cancelButton.click();
  179 |     await this.root.waitFor({ state: 'hidden', timeout: 15_000 });
  180 |   }
  181 |   /**
  182 |    * Waits for the dialog to close; false if it is still open after the timeout. Save reloads the whole
  183 |    * page, so visibility is polled and an evaluation interrupted by that navigation is simply retried.
  184 |    */
  185 |   async waitClosed(timeout = 30_000): Promise<boolean> {
  186 |     try {
  187 |       await pollFor(async () => ((await this.root.isVisible()) ? undefined : true), { timeout, interval: 500, message: 'dialog to close' });
  188 |       return true;
  189 |     } catch {
  190 |       return false;
  191 |     }
  192 |   }
  193 | }
  194 | 
```