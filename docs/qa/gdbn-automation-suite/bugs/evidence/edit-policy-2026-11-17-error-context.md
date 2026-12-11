# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: features\05-gdbn-policy.feature.spec.js >> GDBN / GDBN-Z Policies — create, edit, version prompt >> TC-GDBN-REG-018 - Verify that cancelling the policy edit window leaves the policy unchanged
- Location: .features-gen\features\05-gdbn-policy.feature.spec.js:59:7

# Error details

```
TimeoutError: locator.click: Timeout 60000ms exceeded.
Call log:
  - waiting for getByTestId('created-policy').getByTestId('cancel-btn')
    - locator resolved to <input onclick="" type="button" value="Cancel" id="cancel-btn" name="cancelStep1" data-dismiss="modal" class="btn btn-default" data-request-url="/Policies/Index"/>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="modal1">…</div> intercepts pointer events
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="modal1">…</div> intercepts pointer events
    - retrying click action
      - waiting 100ms
    110 × waiting for element to be visible, enabled and stable
        - element is visible, enabled and stable
        - scrolling into view if needed
        - done scrolling
        - <div class="modal1">…</div> intercepts pointer events
      - retrying click action
        - waiting 500ms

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
    - generic [ref=e238]:
      - generic [ref=e242]:
        - heading " Policies" [level=3] [ref=e243]:
          - generic [ref=e244]: 
          - text: Policies
        - heading "yieldWerx Policies" [level=5] [ref=e245]
      - generic [ref=e246]:
        - generic [ref=e248]:
          - generic "New GDBN Policy" [ref=e249]:
            - generic [ref=e250]: 
            - generic [ref=e251]: New Policy
          - generic:
            - generic: 
        - generic [ref=e254]:
          - generic [ref=e255]:
            - generic [ref=e256]:
              - link [ref=e257] [cursor=pointer]:
                - /url: javascript:void(0)
              - generic [ref=e259]: Policies
            - grid "Policies Action Policy Name Type Device Test Program Is GDBN-Z Enabled Delete GDBN-REG-Policy-Edited T.P 4670 PREBAKE Yes GDBN-REG-Policy-DL D 4670 ALL Yes GDBN-REG-Policy-SkipDetect T.P 4670 PREBAKE Yes GDBN-REG-Policy-TP T.P 4670 PREBAKE Yes Columns Page 1 of 1 105 View 1 - 4 of 4" [ref=e262]:
              - rowgroup [ref=e263]:
                - rowheader "Action Policy Name Type Device Test Program Is GDBN-Z Enabled Delete" [ref=e264]:
                  - columnheader "Action" [ref=e265]:
                    - generic [ref=e267] [cursor=pointer]: Action
                  - columnheader "Policy Name" [ref=e268]:
                    - generic [ref=e270] [cursor=pointer]: Policy Name
                  - columnheader "Type" [ref=e271]:
                    - generic [ref=e273] [cursor=pointer]: Type
                  - columnheader "Device" [ref=e274]:
                    - generic [ref=e276] [cursor=pointer]: Device
                  - columnheader "Test Program" [ref=e277]:
                    - generic [ref=e279] [cursor=pointer]: Test Program
                  - columnheader "Is GDBN-Z Enabled" [ref=e280]:
                    - generic [ref=e282] [cursor=pointer]: Is GDBN-Z Enabled
                  - columnheader "Delete" [ref=e283]:
                    - generic [ref=e285] [cursor=pointer]: Delete
                - rowheader [ref=e286]:
                  - columnheader [ref=e287]
                  - columnheader [ref=e289]:
                    - table [ref=e291]:
                      - rowgroup [ref=e292]:
                        - row [ref=e293]:
                          - cell [ref=e294]:
                            - textbox [ref=e295]
                  - columnheader [ref=e296]:
                    - table [ref=e298]:
                      - rowgroup [ref=e299]:
                        - row [ref=e300]:
                          - cell [ref=e301]:
                            - textbox [ref=e302]
                  - columnheader [ref=e303]:
                    - table [ref=e305]:
                      - rowgroup [ref=e306]:
                        - row [ref=e307]:
                          - cell [ref=e308]:
                            - textbox [ref=e309]
                  - columnheader [ref=e310]:
                    - table [ref=e312]:
                      - rowgroup [ref=e313]:
                        - row [ref=e314]:
                          - cell [ref=e315]:
                            - textbox [ref=e316]
                  - columnheader [ref=e317]:
                    - table [ref=e319]:
                      - rowgroup [ref=e320]:
                        - row [ref=e321]:
                          - cell [ref=e322]:
                            - textbox [ref=e323]
                  - columnheader [ref=e324]
            - grid "Policies Action Policy Name Type Device Test Program Is GDBN-Z Enabled Delete GDBN-REG-Policy-Edited T.P 4670 PREBAKE Yes GDBN-REG-Policy-DL D 4670 ALL Yes GDBN-REG-Policy-SkipDetect T.P 4670 PREBAKE Yes GDBN-REG-Policy-TP T.P 4670 PREBAKE Yes Columns Page 1 of 1 105 View 1 - 4 of 4" [ref=e328]:
              - rowgroup [ref=e329]:
                - row:
                  - gridcell
                  - gridcell
                  - gridcell
                  - gridcell
                  - gridcell
                  - gridcell
                  - gridcell
                - row "GDBN-REG-Policy-Edited T.P 4670 PREBAKE Yes" [selected] [ref=e330]:
                  - gridcell [ref=e331]:
                    - button [ref=e332] [cursor=pointer]
                  - gridcell "GDBN-REG-Policy-Edited" [ref=e334]
                  - gridcell "T.P" [ref=e335]
                  - gridcell "4670" [ref=e336]
                  - gridcell "PREBAKE" [ref=e337]
                  - gridcell "Yes" [ref=e338]
                  - gridcell [ref=e339]:
                    - button [ref=e340] [cursor=pointer]
                - row "GDBN-REG-Policy-DL D 4670 ALL Yes" [ref=e342]:
                  - gridcell [ref=e343]:
                    - button [ref=e344] [cursor=pointer]
                  - gridcell "GDBN-REG-Policy-DL" [ref=e346]
                  - gridcell "D" [ref=e347]
                  - gridcell "4670" [ref=e348]
                  - gridcell "ALL" [ref=e349]
                  - gridcell "Yes" [ref=e350]
                  - gridcell [ref=e351]:
                    - button [ref=e352] [cursor=pointer]
                - row "GDBN-REG-Policy-SkipDetect T.P 4670 PREBAKE Yes" [ref=e354]:
                  - gridcell [ref=e355]:
                    - button [ref=e356] [cursor=pointer]
                  - gridcell "GDBN-REG-Policy-SkipDetect" [ref=e358]
                  - gridcell "T.P" [ref=e359]
                  - gridcell "4670" [ref=e360]
                  - gridcell "PREBAKE" [ref=e361]
                  - gridcell "Yes" [ref=e362]
                  - gridcell [ref=e363]:
                    - button [ref=e364] [cursor=pointer]
                - row "GDBN-REG-Policy-TP T.P 4670 PREBAKE Yes" [ref=e366]:
                  - gridcell [ref=e367]:
                    - button [ref=e368] [cursor=pointer]
                  - gridcell "GDBN-REG-Policy-TP" [ref=e370]
                  - gridcell "T.P" [ref=e371]
                  - gridcell "4670" [ref=e372]
                  - gridcell "PREBAKE" [ref=e373]
                  - gridcell "Yes" [ref=e374]
                  - gridcell [ref=e375]:
                    - button [ref=e376] [cursor=pointer]
          - group [ref=e379]:
            - row "Columns Page 1 of 1 105 View 1 - 4 of 4" [ref=e380]:
              - rowgroup [ref=e381]:
                - row "Columns Page 1 of 1 105 View 1 - 4 of 4" [ref=e382]:
                  - cell "Columns" [ref=e383]:
                    - table [ref=e384]:
                      - rowgroup [ref=e385]:
                        - row "Columns" [ref=e386]:
                          - cell "Columns" [ref=e387] [cursor=pointer]:
                            - generic [ref=e388]: Columns
                  - cell "Page 1 of 1 105" [ref=e390]:
                    - table [ref=e391]:
                      - rowgroup [ref=e392]:
                        - row "Page 1 of 1 105" [ref=e393]:
                          - cell [ref=e394]
                          - cell [ref=e396]
                          - cell [ref=e398]
                          - cell "Page 1 of 1" [ref=e400]:
                            - text: Page
                            - textbox [ref=e401]: "1"
                            - text: of 1
                          - cell [ref=e402]
                          - cell [ref=e404]
                          - cell [ref=e406]
                          - cell "105" [ref=e408]:
                            - listbox [ref=e409] [cursor=pointer]:
                              - option "15"
                              - option "30"
                              - option "45"
                              - option "60"
                              - option "75"
                              - option "90"
                              - option "105" [selected]
                  - cell "View 1 - 4 of 4" [ref=e410]:
                    - generic [ref=e411]: View 1 - 4 of 4
        - dialog [ref=e414]:
          - generic [ref=e415]:
            - generic [ref=e416]:
              - button [ref=e417] [cursor=pointer]: ×
              - heading [level=6] [ref=e418]:
                - generic [ref=e419]: 
                - text: Create Policy
              - generic [ref=e420]:
                - generic [ref=e421]:
                  - text: Policy Name
                  - generic [ref=e422]: "*"
                  - textbox [active] [ref=e423]: GDBN-REG-Policy-Cancelled
                - generic [ref=e424]:
                  - text: Type
                  - combobox [ref=e425] [cursor=pointer]
                - generic [ref=e426]:
                  - text: Devices
                  - combobox [ref=e427] [cursor=pointer]
                - generic [ref=e428]:
                  - text: Test Programs
                  - combobox [ref=e429] [cursor=pointer]
                - generic [ref=e430]:
                  - text: Bin Type
                  - combobox [ref=e431] [cursor=pointer]
            - generic [ref=e433]:
              - list [ref=e435]:
                - listitem [ref=e436]:
                  - link [ref=e437]:
                    - /url: "#xy-rule"
                    - text: GDBN / GDBN-Z Rules
              - generic [ref=e445]:
                - grid [ref=e448]:
                  - rowgroup [ref=e449]:
                    - rowheader [ref=e450]:
                      - columnheader [ref=e451]:
                        - generic [ref=e453] [cursor=pointer]: IsSelectedRule
                      - columnheader [ref=e454]:
                        - generic [ref=e456] [cursor=pointer]: Rule Name
                      - columnheader [ref=e457]:
                        - generic [ref=e459] [cursor=pointer]: Type
                      - columnheader [ref=e460]:
                        - generic [ref=e462] [cursor=pointer]: Minimum Die(s) for SFM Gross Filtering
                      - columnheader [ref=e463]:
                        - generic [ref=e465] [cursor=pointer]: Minimum Die(s) for SFM Repeater Filtering
                      - columnheader [ref=e466]:
                        - generic [ref=e468] [cursor=pointer]: Match Ratio Optimization Selection
                      - columnheader [ref=e469]:
                        - generic [ref=e471] [cursor=pointer]: Match Ratio Target
                      - columnheader [ref=e472]:
                        - generic [ref=e474] [cursor=pointer]: GDBN Percent Target
                      - columnheader [ref=e475]:
                        - generic [ref=e477] [cursor=pointer]: GDBN Loss Target
                      - columnheader [ref=e478]:
                        - generic [ref=e480] [cursor=pointer]: Initial SFM Gross Filtering Threshold
                      - columnheader [ref=e481]:
                        - generic [ref=e483] [cursor=pointer]: Initial SFM Repeat Filtering Threshold
                      - columnheader [ref=e484]:
                        - generic [ref=e486] [cursor=pointer]: Repeater Field Size (n*n) [Rows]
                      - columnheader [ref=e487]:
                        - generic [ref=e489] [cursor=pointer]: Repeater Field Size (n*n) [Columns]
                      - columnheader [ref=e490]:
                        - generic [ref=e492] [cursor=pointer]: Pass Bins
                      - columnheader [ref=e493]:
                        - generic [ref=e495] [cursor=pointer]: Fail Bins
                      - columnheader [ref=e496]:
                        - generic [ref=e498] [cursor=pointer]: GDBN Bins
                      - columnheader [ref=e499]:
                        - generic [ref=e501] [cursor=pointer]: Is GDBN-Z Enabled
                      - columnheader [ref=e502]:
                        - generic [ref=e504] [cursor=pointer]: GDBN-Z Threshold
                      - columnheader [ref=e505]:
                        - generic [ref=e507] [cursor=pointer]: Is GDBN-Z After Lot Complete
                      - columnheader [ref=e508]:
                        - generic [ref=e510] [cursor=pointer]: Minimum Wafers to Run GDBN-Z
                - grid [ref=e513]:
                  - rowgroup [ref=e514]:
                    - row [ref=e515]:
                      - gridcell [ref=e516]
                      - gridcell [ref=e517]
                      - gridcell [ref=e518]
                      - gridcell [ref=e519]
                      - gridcell [ref=e520]
                      - gridcell [ref=e521]
                      - gridcell [ref=e522]
                      - gridcell [ref=e523]
                      - gridcell [ref=e524]
                      - gridcell [ref=e525]
                      - gridcell [ref=e526]
                      - gridcell [ref=e527]
                      - gridcell [ref=e528]
                      - gridcell [ref=e529]
                      - gridcell [ref=e530]
                      - gridcell [ref=e531]
                      - gridcell [ref=e532]
                      - gridcell [ref=e533]
                      - gridcell [ref=e534]
                      - gridcell [ref=e535]
          - generic [ref=e536]:
            - button [ref=e537] [cursor=pointer]: Save
            - button [ref=e538] [cursor=pointer]: Cancel
  - generic [ref=e540]:
    - text: "Copyright © 2026 yieldWerx Technologies, Inc. All rights reserved. Page Load Time: 147 ms, 0.147 sec"
    - generic [ref=e541]: Version 4.2.27.22022
  - text:  
```

# Test source

```ts
  1   | import { type Locator, type Page } from '@playwright/test';
  2   | 
  3   | import { waitForAjaxOverlayGone } from '@core/waits';
  4   | import { BaseComponent } from './BaseComponent';
  5   | 
  6   | /**
  7   |  * "Create Policy" dialog on GDBN / GDBN-Z Policies (#created-policy). Recon
  8   |  * ids: PolicyName, ddlSelection (Type: Device / Test Program), Device,
  9   |  * Test_Program, bintype (Hard Bin / Soft Bin); the rules table is jqGrid
  10  |  * #GetGDBNRuleGrid whose first column is a select radio per rule.
  11  |  */
  12  | export class PolicyDialog extends BaseComponent {
  13  |   constructor(page: Page) {
  14  |     super(page, page.getByTestId('created-policy'));
  15  |   }
  16  | 
  17  |   async waitOpen(): Promise<void> {
  18  |     await this.byTestId('PolicyName').waitFor({ state: 'visible', timeout: 30_000 });
  19  |     await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  20  |   }
  21  | 
  22  |   async isOpen(): Promise<boolean> {
  23  |     return this.byTestId('PolicyName').isVisible();
  24  |   }
  25  | 
  26  |   async setName(name: string): Promise<void> {
  27  |     await this.byTestId('PolicyName').fill(name);
  28  |   }
  29  | 
  30  |   private async select(id: string, label: string): Promise<void> {
  31  |     const s = this.byTestId(id);
  32  |     await s.locator('option', { hasText: label }).first().waitFor({ state: 'attached', timeout: 30_000 });
  33  |     await s.selectOption({ label });
  34  |     await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  35  |   }
  36  | 
  37  |   async setType(type: 'Device' | 'Test Program'): Promise<void> {
  38  |     await this.select('ddlSelection', type);
  39  |   }
  40  | 
  41  |   async setDevice(device: string): Promise<void> {
  42  |     await this.select('Device', device);
  43  |   }
  44  | 
  45  |   async setTestProgram(tp: string): Promise<void> {
  46  |     await this.select('Test_Program', tp);
  47  |   }
  48  | 
  49  |   async setBinType(binType: string): Promise<void> {
  50  |     await this.select('bintype', binType);
  51  |   }
  52  | 
  53  |   get rulesGrid(): Locator {
  54  |     return this.byTestId('GetGDBNRuleGrid');
  55  |   }
  56  | 
  57  |   ruleRow(name: string): Locator {
  58  |     return this.rulesGrid.locator('tr.jqgrow').filter({ has: this.page.locator('td[aria-describedby="GetGDBNRuleGrid_Rule_Name"]').getByText(name, { exact: true }) });
  59  |   }
  60  | 
  61  |   async ruleNames(): Promise<string[]> {
  62  |     await waitForAjaxOverlayGone(this.page).catch(() => undefined);
  63  |     return this.rulesGrid.locator('td[aria-describedby="GetGDBNRuleGrid_Rule_Name"]').allInnerTexts();
  64  |   }
  65  | 
  66  |   async waitForRule(name: string): Promise<void> {
  67  |     try {
  68  |       await this.ruleRow(name).first().waitFor({ state: 'visible', timeout: 30_000 });
  69  |     } catch {
  70  |       throw new Error(`Rule "${name}" is not offered in the policy's rules table; offered: [${(await this.ruleNames()).join(', ')}]`);
  71  |     }
  72  |   }
  73  | 
  74  |   async selectRule(name: string): Promise<void> {
  75  |     await this.waitForRule(name);
  76  |     const row = this.ruleRow(name).first();
  77  |     const radio = row.locator('input[type="radio"]');
  78  |     if (await radio.count()) await radio.first().check();
  79  |     else await row.getByText(name, { exact: true }).click();
  80  |   }
  81  | 
  82  |   async save(): Promise<void> {
  83  |     await this.overlayGone();
  84  |     await this.byTestId('button-save').click();
  85  |   }
  86  | 
  87  |   /** The edit window keeps the app's loading overlay up while it loads the rules table; wait for it before acting. */
  88  |   private async overlayGone(): Promise<void> {
  89  |     await this.page.locator('.modal1').waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
  90  |   }
  91  | 
  92  |   async cancel(): Promise<void> {
  93  |     await this.overlayGone();
> 94  |     await this.byTestId('cancel-btn').click();
      |                                       ^ TimeoutError: locator.click: Timeout 60000ms exceeded.
  95  |   }
  96  | 
  97  |   async errorText(): Promise<string> {
  98  |     return ((await this.byTestId('error-message2').textContent().catch(() => '')) ?? '').trim();
  99  |   }
  100 | }
  101 | 
```