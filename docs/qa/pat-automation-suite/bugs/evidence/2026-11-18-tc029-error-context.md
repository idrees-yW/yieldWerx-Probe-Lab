# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: features\06-pat-manual-pat.feature.spec.js >> Manual PAT — run, verify yield, interact, downgrade, save MP wafer >> TC-PAT-REG-029 - Verify that Manual PAT applies the edited static rule's new seed limits, not the old ones
- Location: .features-gen\features\06-pat-manual-pat.feature.spec.js:208:7

# Error details

```
Error: PAT Fail Count vs oracle

expect(received).toBe(expected) // Object.is equality

Expected: 24
Received: 1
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
    - generic [ref=e240]:
      - generic [ref=e241]:
        - text: "Facility/Work Center/Device/Test Program: CUSTOMER X/WAFER SORT/4670/PREBAKE"
        - button "Back to Data Selection" [ref=e243] [cursor=pointer]
      - generic [ref=e244]:
        - generic [ref=e247]:
          - 'grid "Action Order # Rule Name Test # Test Name UOM Low Limit Hi Limit PAT Seed Limit Low PAT Seed Limit High Total Die Count Original Good Count Original Fail Count Original Yield % PAT Fail Count PAT Fail % Post PAT Good Count Post PAT Yield % 0 PAT-REG-CX-STATIC-TP-COPY 800 Contact_Test tdat_clk 49 V -10 10 0.654317518518518 0.657840481481481 741 698 32 94.2 1 0.13 697 94.06" [ref=e250]':
            - rowgroup [ref=e251]:
              - 'rowheader "Action Order # Rule Name Test # Test Name UOM Low Limit Hi Limit PAT Seed Limit Low PAT Seed Limit High Total Die Count Original Good Count Original Fail Count Original Yield % PAT Fail Count PAT Fail % Post PAT Good Count Post PAT Yield %" [ref=e252]':
                - columnheader [ref=e253]:
                  - checkbox [ref=e255] [cursor=pointer]
                - columnheader "Action" [ref=e256]:
                  - generic [ref=e258]: Action
                - 'columnheader "Order #" [ref=e259]':
                  - generic [ref=e261]: "Order #"
                - columnheader "Rule Name" [ref=e262]:
                  - generic [ref=e264]: Rule Name
                - 'columnheader "Test #" [ref=e265]':
                  - generic [ref=e267]: "Test #"
                - columnheader "Test Name" [ref=e268]:
                  - generic [ref=e270]: Test Name
                - columnheader "UOM" [ref=e271]:
                  - generic [ref=e273]: UOM
                - columnheader "Low Limit" [ref=e274]:
                  - generic [ref=e276]: Low Limit
                - columnheader "Hi Limit" [ref=e277]:
                  - generic [ref=e279]: Hi Limit
                - columnheader "PAT Seed Limit Low" [ref=e280]:
                  - generic [ref=e282]: PAT Seed Limit Low
                - columnheader "PAT Seed Limit High" [ref=e283]:
                  - generic [ref=e285]: PAT Seed Limit High
                - columnheader "Total Die Count" [ref=e286]:
                  - generic [ref=e288]: Total Die Count
                - columnheader "Original Good Count" [ref=e289]:
                  - generic [ref=e291]: Original Good Count
                - columnheader "Original Fail Count" [ref=e292]:
                  - generic [ref=e294]: Original Fail Count
                - columnheader "Original Yield %" [ref=e295]:
                  - generic [ref=e297]: Original Yield %
                - columnheader "PAT Fail Count" [ref=e298]:
                  - generic [ref=e300]: PAT Fail Count
                - columnheader "PAT Fail %" [ref=e301]:
                  - generic [ref=e303]: PAT Fail %
                - columnheader "Post PAT Good Count" [ref=e304]:
                  - generic [ref=e306]: Post PAT Good Count
                - columnheader "Post PAT Yield %" [ref=e307]:
                  - generic [ref=e309]: Post PAT Yield %
          - 'grid "Action Order # Rule Name Test # Test Name UOM Low Limit Hi Limit PAT Seed Limit Low PAT Seed Limit High Total Die Count Original Good Count Original Fail Count Original Yield % PAT Fail Count PAT Fail % Post PAT Good Count Post PAT Yield % 0 PAT-REG-CX-STATIC-TP-COPY 800 Contact_Test tdat_clk 49 V -10 10 0.654317518518518 0.657840481481481 741 698 32 94.2 1 0.13 697 94.06" [ref=e312]':
            - rowgroup [ref=e313]:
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
              - row "0 PAT-REG-CX-STATIC-TP-COPY 800 Contact_Test tdat_clk 49 V -10 10 0.654317518518518 0.657840481481481 741 698 32 94.2 1 0.13 697 94.06" [selected] [ref=e314]:
                - gridcell [ref=e315]:
                  - checkbox [checked] [ref=e316] [cursor=pointer]
                - gridcell [ref=e317]:
                  - button [ref=e318] [cursor=pointer]
                - gridcell "0" [ref=e320]
                - gridcell "PAT-REG-CX-STATIC-TP-COPY" [ref=e321]
                - gridcell "800" [ref=e322]
                - gridcell "Contact_Test tdat_clk 49" [ref=e323]
                - gridcell "V" [ref=e324]
                - gridcell "-10" [ref=e325]
                - gridcell "10" [ref=e326]
                - gridcell "0.654317518518518" [ref=e327]
                - gridcell "0.657840481481481" [ref=e328]
                - gridcell "741" [ref=e329]
                - gridcell "698" [ref=e330]
                - gridcell "32" [ref=e331]
                - gridcell "94.2" [ref=e332]
                - gridcell "1" [ref=e333]
                - gridcell "0.13" [ref=e334]
                - gridcell "697" [ref=e335]
                - gridcell "94.06" [ref=e336]
        - generic [ref=e339]:
          - grid "Lot Wafer P (Probe Count) 73631 6 1" [ref=e342]:
            - rowgroup [ref=e343]:
              - rowheader "Lot Wafer P (Probe Count)" [ref=e344]:
                - columnheader [ref=e345]:
                  - checkbox [ref=e347] [cursor=pointer]
                - columnheader "Lot" [ref=e348]:
                  - generic [ref=e350] [cursor=pointer]: Lot
                - columnheader "Wafer" [ref=e351]:
                  - generic [ref=e353] [cursor=pointer]: Wafer
                - columnheader "P (Probe Count)" [ref=e354]:
                  - generic [ref=e356] [cursor=pointer]: P (Probe Count)
          - grid "Lot Wafer P (Probe Count) 73631 6 1" [ref=e359]:
            - rowgroup [ref=e360]:
              - row:
                - gridcell
                - gridcell
                - gridcell
                - gridcell
              - row "73631 6 1" [selected] [ref=e361]:
                - gridcell [ref=e362]:
                  - checkbox [checked] [ref=e363] [cursor=pointer]
                - gridcell "73631" [ref=e364]
                - gridcell "6" [ref=e365]
                - gridcell "1" [ref=e366]
      - generic [ref=e368]:
        - generic [ref=e369]:
          - button "GENERATE ASSEMBLY MAP" [disabled] [ref=e370]
          - button "DOWN GRADE / SCRAP DIE" [ref=e371] [cursor=pointer]
          - button "SAVE TO YIELDWERX" [ref=e372] [cursor=pointer]
        - generic [ref=e373]:
          - generic [ref=e374]:
            - checkbox [ref=e375] [cursor=pointer]
            - text: Apply Rules with Order Sequence
          - generic [ref=e376]:
            - checkbox [ref=e377] [cursor=pointer]
            - text: Separate Chart by Site/Node/Zone
        - button "EXECUTE" [active] [ref=e379] [cursor=pointer]
      - generic [ref=e382]:
        - list [ref=e383]:
          - listitem [ref=e384]:
            - link "Wafer Map" [ref=e385]:
              - /url: "#wafer-map-con"
          - listitem [ref=e386]:
            - link "Histogram" [ref=e387] [cursor=pointer]:
              - /url: "#histogram-con"
          - listitem [ref=e388]:
            - link "Trend" [ref=e389] [cursor=pointer]:
              - /url: "#trend-graph-con"
          - listitem [ref=e390]:
            - link "Summary" [ref=e391] [cursor=pointer]:
              - /url: "#summary"
        - generic [ref=e393]:
          - generic [ref=e394]:
            - generic [ref=e395]:
              - text: "Total Dies:"
              - generic [ref=e396]: "741"
            - generic [ref=e397]:
              - generic [ref=e398]:
                - button "<" [ref=e399] [cursor=pointer]
                - combobox [ref=e400] [cursor=pointer]:
                  - option "73631" [selected]
                - button ">" [ref=e401] [cursor=pointer]
              - generic [ref=e402]:
                - button "<" [ref=e403] [cursor=pointer]
                - combobox [ref=e404] [cursor=pointer]:
                  - option "6[1]" [selected]
                - button ">" [ref=e405] [cursor=pointer]
            - generic [ref=e406]:
              - generic [ref=e407]:
                - text: "Bin Type:"
                - combobox [ref=e408] [cursor=pointer]:
                  - option "Hard Bin"
                  - option "Soft Bin" [selected]
              - generic [ref=e409]:
                - text: "Specify Bins:"
                - combobox [ref=e410] [cursor=pointer]:
                  - option "All" [selected]
                  - option "Custom"
          - generic [ref=e411]:
            - generic [ref=e412]:
              - generic [ref=e414]: PRE PAT WAFER
              - generic [ref=e416]:
                - generic [ref=e418]: "Yield: 94.20%"
                - generic [ref=e420]: "Pass Count: 698"
                - generic [ref=e422]: "Fail Count: 32"
              - img [ref=e426]:
                - generic [ref=e429]: Values
                - generic [ref=e431]: Values
                - generic [ref=e1164]:
                  - generic [ref=e1165]: "0"
                  - generic [ref=e1166]: "2"
                  - generic [ref=e1167]: "4"
                  - generic [ref=e1168]: "6"
                  - generic [ref=e1169]: "8"
                  - generic [ref=e1170]: "10"
                  - generic [ref=e1171]: "12"
                  - generic [ref=e1172]: "14"
                  - generic [ref=e1173]: "16"
                  - generic [ref=e1174]: "18"
                  - generic [ref=e1175]: "20"
                  - generic [ref=e1176]: "22"
              - generic [ref=e1182]:
                - text: 
                - link "Legend" [ref=e1183] [cursor=pointer]:
                  - /url: "#"
                - button "Zoom" [ref=e1184] [cursor=pointer]
            - generic [ref=e1185]:
              - generic [ref=e1187]: POST PAT WAFER
              - generic [ref=e1189]:
                - generic [ref=e1191]: "Yield: 94.06%"
                - generic [ref=e1193]: "Pass Count: 697"
                - generic [ref=e1195]: "Fail Count: 33"
              - img [ref=e1199]:
                - generic [ref=e1202]: Values
                - generic [ref=e1204]: Values
                - generic [ref=e1937]:
                  - generic [ref=e1938]: "0"
                  - generic [ref=e1939]: "2"
                  - generic [ref=e1940]: "4"
                  - generic [ref=e1941]: "6"
                  - generic [ref=e1942]: "8"
                  - generic [ref=e1943]: "10"
                  - generic [ref=e1944]: "12"
                  - generic [ref=e1945]: "14"
                  - generic [ref=e1946]: "16"
                  - generic [ref=e1947]: "18"
                  - generic [ref=e1948]: "20"
                  - generic [ref=e1949]: "22"
              - generic [ref=e1955]:
                - text: 
                - link "Legend" [ref=e1956] [cursor=pointer]:
                  - /url: "#"
                - button "Zoom" [ref=e1957] [cursor=pointer]
            - generic [ref=e1958]:
              - generic [ref=e1960]: POST PAT BIN DISTRIBUTION
              - img [ref=e1965]:
                - generic [ref=e1971]: Count
                - generic [ref=e1973]: Percentage
                - generic [ref=e1978]:
                  - generic [ref=e1980]: 94.06%697
                  - generic [ref=e1982]: 4.32%32
                  - generic [ref=e1984]: 0.13%1
                - generic [ref=e1985]:
                  - generic [ref=e1986]: Pass
                  - generic [ref=e1987]: Pre PAT Fails
                  - generic [ref=e1988]: PAT Fails
                - generic [ref=e1989]:
                  - generic [ref=e1990]: "0"
                  - generic [ref=e1991]: "74"
                  - generic [ref=e1992]: "148"
                  - generic [ref=e1993]: "222"
                  - generic [ref=e1994]: "296"
                  - generic [ref=e1995]: "370"
                  - generic [ref=e1996]: "444"
                  - generic [ref=e1997]: "518"
                  - generic [ref=e1998]: "592"
                  - generic [ref=e1999]: "666"
                  - generic [ref=e2000]: "740"
                  - generic [ref=e2001]: "814"
                - generic [ref=e2002]:
                  - generic [ref=e2003]: 0%
                  - generic [ref=e2004]: 10%
                  - generic [ref=e2005]: 20%
                  - generic [ref=e2006]: 30%
                  - generic [ref=e2007]: 40%
                  - generic [ref=e2008]: 50%
                  - generic [ref=e2009]: 60%
                  - generic [ref=e2010]: 70%
                  - generic [ref=e2011]: 80%
                  - generic [ref=e2012]: 90%
                  - generic [ref=e2013]: 100%
              - generic [ref=e2019]:
                - text: 
                - button "Zoom" [ref=e2020] [cursor=pointer]
  - generic [ref=e2025]:
    - text: "Copyright © 2026 yieldWerx Technologies, Inc. All rights reserved. Page Load Time: 164 ms, 0.164 sec"
    - generic [ref=e2026]: Version 4.2.27.22022
  - text:  
```

# Test source

```ts
  497 |           if (!c || !c.renderTo.offsetWidth) continue;
  498 |           for (const s of c.series) {
  499 |             const p = s.points?.find((pt) => pt.x === x && pt.y === y);
  500 |             if (p) {
  501 |               p.select(true, true);
  502 |               return true;
  503 |             }
  504 |           }
  505 |         }
  506 |         return false;
  507 |       },
  508 |       { x: d.X, y: d.Y },
  509 |     );
  510 |     expect(ok, `die (${d.X},${d.Y}) selectable on the wafer map window`).toBe(true);
  511 |   }
  512 |   scenarioState.set('downgraded', good);
  513 | });
  514 | 
  515 | When('the user sets Hard Bin Number {string} and Soft Bin Number {string} and clicks "Down Grade \\/ Scrape Die"', async ({ resultPage }, hb: string, sb: string) => {
  516 |   assertWaferWritesAllowed('Down Grade / Scrap Die');
  517 |   await resultPage.downgradeHardBin.fill(hb);
  518 |   await resultPage.downgradeSoftBin.fill(sb);
  519 |   await expect(resultPage.downgradeHardBin).toHaveValue(hb);
  520 |   await expect(resultPage.downgradeSoftBin).toHaveValue(sb);
  521 |   await resultPage.downgradeConfirmButton.click();
  522 | });
  523 | 
  524 | Then('a success message is shown and the Manual PAT main window is displayed', async ({ resultPage }) => {
  525 |   expect(await resultPage.dialogs.waitForToast(/success/i, 60_000)).toMatch(/success/i);
  526 |   await expect(resultPage.executeButton).toBeVisible();
  527 | });
  528 | 
  529 | Then(/^the new MP WAFER row for lot "([^"]+)" wafer "([^"]+)" has Probing_Sequence -5 and Good_Count = recorded oracle Good_Count - (\d+)$/, async ({ scenarioState }, lot: string, wafer: string, n: string) => {
  530 |   const rows = await pollFor(async () => {
  531 |     const r = newMpWafers(scenarioState, lot, wafer);
  532 |     return r.length ? r : undefined;
  533 |   }, { timeout: 120_000, message: 'the saved MP wafer row' });
  534 |   expect(rows.length).toBe(1);
  535 |   const g = rows[0] as WaferRow;
  536 |   scenarioState.set('generated', g);
  537 |   expect(Number(g.Probing_Sequence)).toBe(MP_WAFER_PS);
  538 |   expect(Number(g.Good_Count)).toBe(need<number>(scenarioState, 'oracleGood') - Number(n));
  539 | });
  540 | 
  541 | Then(/^BIN_SUMMARY for that MP wafer holds bin (\d+) = (\d+)$/, async ({ scenarioState }, bin: string, n: string) => {
  542 |   const g = need<WaferRow>(scenarioState, 'generated');
  543 |   const r = one<{ n: number }>(`select sum(NumberOfParts) n from BIN_SUMMARY where Wafer_Sequence=${g.Wafer_Sequence} and upper(left(BinRecordType,1))='H' and HeadNumber=255 and BinNumber=${Number(bin)}`);
  544 |   expect(Number(r?.n ?? 0)).toBe(Number(n));
  545 | });
  546 | 
  547 | Then(/^the 2 selected dies carry Hard Bin (\d+) and Soft Bin (\d+) in (\w+)$/, async ({ scenarioState }, hb: string, sb: string, table: string) => {
  548 |   const g = need<WaferRow>(scenarioState, 'generated');
  549 |   for (const d of need<{ X: number; Y: number }[]>(scenarioState, 'downgraded')) {
  550 |     const r = one<{ hb: number; sb: number }>(`select HBin_Number hb, SBin_Number sb from ${table} where Wafer_Sequence=${g.Wafer_Sequence} and X=${d.X} and Y=${d.Y}`);
  551 |     expect(Number(r?.hb), `die (${d.X},${d.Y}) hard bin`).toBe(Number(hb));
  552 |     expect(Number(r?.sb), `die (${d.X},${d.Y}) soft bin`).toBe(Number(sb));
  553 |   }
  554 | });
  555 | 
  556 | // ---------------------------------------------------------------- 029
  557 | 
  558 | Given(/^the oracle for rule "([^"]+)" with its K-(\d+) seed limits on lot "([^"]+)" wafer "([^"]+)" is computed$/, async ({ scenarioState }, rule: string, k: string, lot: string, wafer: string) => {
  559 |   const r = requireActiveRule(rule);
  560 |   expect(Number(r.Static_Val_K), `${rule} stores K ${k}`).toBe(Number(k));
  561 |   // TC-PAT-REG-010 calculated the K-5 seed over lots 73631 and 73632.
  562 |   const seed = seedOracle({ facility: r.Facility, device: DATA.device, testProgram: DATA.testProgram, lots: DATA.lots, k: Number(k), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName });
  563 |   const o = waferOracle(sourceWafer(r.Facility, lot, wafer), [r], new Map([[rule, { lo: seed.lo, hi: seed.hi }]]));
  564 |   scenarioState.set('seedNew', seed);
  565 |   scenarioState.set('oracle', o);
  566 |   scenarioState.set('ruleUnderTest', r);
  567 |   note('oracle', `K${k} seed ${seed.lo}..${seed.hi}: ${o.fails.length} PAT fail(s) on ${lot}/${wafer}`);
  568 | });
  569 | 
  570 | Given(/^the oracle with its former K-(\d+) seed limits gives a different PAT fail count$/, async ({ scenarioState }, k: string) => {
  571 |   const r = need<{ Facility: string; Rule_Name: string } & Record<string, unknown>>(scenarioState, 'ruleUnderTest');
  572 |   const o = need<WaferOracle>(scenarioState, 'oracle');
  573 |   // TC-PAT-REG-008 calculated the K-4 seed over lot 73631 only.
  574 |   const old: RobustLimits = seedOracle({ facility: r.Facility, device: DATA.device, testProgram: DATA.testProgram, lots: ['73631'], k: Number(k), testNumber: DATA.parameter.testNumber, testName: DATA.parameter.testName });
  575 |   const oldO = waferOracle(o.source, [requireActiveRule(r.Rule_Name)], new Map([[r.Rule_Name, { lo: old.lo, hi: old.hi }]]));
  576 |   note('oracle', `former K${k} seed ${old.lo}..${old.hi}: ${oldO.fails.length} PAT fail(s)`);
  577 |   expect(oldO.fails.length, 'K-4 and K-5 PAT fail counts differ (the case discriminates)').not.toBe(o.fails.length);
  578 | });
  579 | 
  580 | When(/^the user runs Manual PAT with policy "([^"]+)" on Facility "([^"]+)" lot "([^"]+)" wafer "([^"]+)" and clicks "EXECUTE"$/, async ({ manualPatPage, resultPage, scenarioState }, policy: string, facility: string, lot: string, wafer: string) => {
  581 |   await selectAndRun(manualPatPage, facility, lot, wafer, policy);
  582 |   await resultPage.execute();
  583 |   scenarioState.set('run', { lot, wafer, policy, facility });
  584 | });
  585 | 
  586 | Then(/^the low and high limits shown for "([^"]+)" equal the K-(\d+) seed limits$/, async ({ resultPage, scenarioState }, rule: string, _k: string) => {
  587 |   const seed = need<RobustLimits>(scenarioState, 'seedNew');
  588 |   const lo = Number(await resultPage.ruleCell(rule, 'seedLow'));
  589 |   const hi = Number(await resultPage.ruleCell(rule, 'seedHigh'));
  590 |   expect(Math.abs(lo - seed.lo), `shown low ${lo} vs K-5 seed ${seed.lo}`).toBeLessThanOrEqual(1e-6);
  591 |   expect(Math.abs(hi - seed.hi), `shown high ${hi} vs K-5 seed ${seed.hi}`).toBeLessThanOrEqual(1e-6);
  592 | });
  593 | 
  594 | Then(/^the generated wafer's PAT fail count equals the K-(\d+) oracle count$/, async ({ resultPage, scenarioState }, _k: string) => {
  595 |   const o = need<WaferOracle>(scenarioState, 'oracle');
  596 |   const r = need<{ Rule_Name: string }>(scenarioState, 'ruleUnderTest');
> 597 |   expect(Number(await resultPage.ruleCell(r.Rule_Name, 'patFailCount')), 'PAT Fail Count vs oracle').toBe(o.fails.length);
      |                                                                                                      ^ Error: PAT Fail Count vs oracle
  598 | });
  599 | 
```