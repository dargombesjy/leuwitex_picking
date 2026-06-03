sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel"
], function (Controller, MessageToast, MessageBox, Filter, FilterOperator, JSONModel) {
    "use strict";

    const ENTITY_SET = "ZLUT_WM_C_PICKING";

    // return Controller.extend("transferint.controller.transferint", {
    return Controller.extend("picking.picking.controller.picking", {
        onInit() {
            const oLocalModel = new JSONModel({
                barcodeId: "",
                warehouse: "",
                deliverynumber: "", // Perbaikan typo dari deliverynumer
                deliveryitem: "",
                handlingUnit: "",
                newHU: false,
                tableData: []
            });
            this.getView().setModel(oLocalModel, "local");
        },

        onSearch() {
            const sBarcode = this.getView().getModel("local").getProperty("/barcodeId");
            if (sBarcode) {
                this._processScan(sBarcode);
            }
        },

        onBarcodeScanSuccess(oEvent) {
            const sBarcode = oEvent.getParameter("text");
            if (sBarcode) {
                this.getView().getModel("local").setProperty("/barcodeId", sBarcode);
                this._processScan(sBarcode);
            }
        },

        async _processScan(sBarcode) {
            const oView = this.getView();
            const oModel = oView.getModel();
            const oLocalModel = oView.getModel("local");
            const aCurrentItems = oLocalModel.getProperty("/tableData");
            const sDelnum = oLocalModel.getProperty("/deliverynumber");
            const sDelitem = oLocalModel.getProperty("/deliveryitem");

            const bAlreadyExists = aCurrentItems.some(item => item.Barcode === sBarcode);

            if (bAlreadyExists) {
                MessageBox.warning("Barcode " + sBarcode + " is already in the list.");
                oLocalModel.setProperty("/barcodeId", "");
                return;
            }

            if (!sDelnum || sDelnum.trim() === "" || !sDelitem || sDelitem.trim() === "") {
                MessageBox.warning("Silakan masukkan Delivery Number dan Item terlebih dahulu.");
                return;
            }

            oView.setBusy(true);

            // const oListBinding = oModel.bindList("/" + ENTITY_SET, undefined, undefined, [
            //     new Filter("Barcode", FilterOperator.EQ, sBarcode)
            // ]);

            // oListBinding.requestContexts(0, 1).then(function (aContexts) {
            //     oView.setBusy(false);

            //     if (aContexts.length === 0) {
            //         MessageBox.error("No stock data found for Barcode: " + sBarcode);
            //         return;
            //     }

            //     const oNewItem = aContexts[0].getObject();
            //     oNewItem._contextPath = aContexts[0].getPath();

            //     aCurrentItems.push(oNewItem);
            //     oLocalModel.setProperty("/tableData", aCurrentItems);
            //     oLocalModel.setProperty("/barcodeId", "");
            //     MessageToast.show("Item added successfully.");

            // }).catch(function (oError) {
            //     oView.setBusy(false);
            //     MessageBox.error("Search failed: " + oError.message);
            // });

            const oListBinding = oModel.bindList("/" + ENTITY_SET, null, null, null);
            try {
                var aContexts = await oListBinding.requestContexts();
                if (aContexts.length === 0) {
                    MessageBox.error("No stock data found for Barcode: " + sBarcode);
                    return;
                }
            } catch (oError) {
                console.log("error")
            }

        },

        onRefreshTable() {
            this.getView().getModel("local").setProperty("/tableData", []);
            MessageToast.show("Table cleared.");
        },

        onPostTransfer() {
            const oView = this.getView();
            const oModel = oView.getModel();
            const oLocalModel = oView.getModel("local");
            const oTable = oView.byId("idItemTable");
            const oMessageManager = sap.ui.getCore().getMessageManager();
            const aSelectedContexts = oTable.getSelectedContexts();

            const sWhse = oLocalModel.getProperty("/warehouse");
            const sDelivnum = oLocalModel.getProperty("/deliverynumber");
            const sDelivitem = oLocalModel.getProperty("/deliveryitem");
            const sHandlingUnit = oLocalModel.getProperty("/handlingUnit");
            const sNewHU = oLocalModel.getProperty("/newHU");

            if ((oTable.getSelectedContexts()).length === 0 || !sWhse || !sDelivnum || !sDelivitem) {
                MessageBox.error("Pilih item yang dicentang atau lengkapi Data Header.");
                return;
            }

            oMessageManager.removeAllMessages();

            // _createHandlingUnit();

            var transferint = _readTransferInt();

            _createWarehouseTasks();


            // // begin remark 02.06.2026
            // oView.setBusy(true);

            // const aPromises = (oTable.getSelectedContexts()).map((oContext) => {
            //     const oItem = oContext.getObject();
            //     const oRowContext = oModel.createBindingContext(oItem._contextPath);
            //     const sActionName = "com.sap.gateway.srvd.zlut_wm_sd_picking.v0001.genhu(...)";
            //     const oAction = oModel.bindContext(sActionName, oRowContext);

            //     oAction.setParameter("warehouse", sWhse);
            //     oAction.setParameter("deliverynumber", sDelivnum);
            //     oAction.setParameter("deliveryitem", sDelivitem);
            //     oAction.setParameter("handlingUnit", sHandlingUnit);
            //     oAction.setParameter("newHU", sNewHU);

            //     return oAction.execute().then(() => {
            //         return { success: true, barcode: oItem.Barcode };
            //     }).catch((oError) => {
            //         return { success: false, barcode: oItem.Barcode, error: oError.message || "Gagal" };
            //     });
            // });

            // Promise.all(aPromises).then((aResults) => {
            //     setTimeout(function () {
            //         oView.setBusy(false);

            //         const aMessages = oMessageManager.getMessageModel().getData();
            //         const aSuccessItems = aResults.filter(res => res.success === true);
            //         const aFailedItems = aResults.filter(res => res.success === false);
            //         const aSuccessBarcodes = aSuccessItems.map(r => r.barcode);

            //         // --- 1. AMBIL PESAN HU CREATED (PESAN GLOBAL) ---
            //         // Kita cari pesan yang mengandung "HU" tapi tidak punya kurung siku barcode "[]"
            //         let aPesanHU = aMessages.filter(m =>
            //             m.message.includes("HU") &&
            //             !m.message.includes("[") &&
            //             (m.type === "Success" || m.numericSeverity === 1)
            //         ).map(m => `📦 ${m.message}`);

            //         // --- 2. RAKIT DETAIL SUKSES (WT) ---
            //         let aDetailSuccess = aSuccessItems.map(res => {
            //             let aChunks = aMessages.filter(m =>
            //                 m.message.includes("[" + res.barcode + "]") &&
            //                 (m.type === "Success" || m.numericSeverity === 1)
            //             );

            //             let sFullText = "";
            //             if (aChunks.length > 0) {
            //                 sFullText = aChunks.map(m => m.message.replace(/^\(\d+\)\s/, "")).join("");
            //             } else {
            //                 sFullText = `[${res.barcode}] Berhasil Konfirmasi`;
            //             }
            //             return `✅ ${sFullText}`;
            //         });

            //         // --- 3. RAKIT DETAIL ERROR ---
            //         let aDetailError = aFailedItems.map(f => {
            //             let aChunks = aMessages.filter(m =>
            //                 m.message.includes("[" + f.barcode + "]") &&
            //                 (m.type === "Error" || m.numericSeverity === 4)
            //             );

            //             let sFullErrorText = "";
            //             if (aChunks.length > 0) {
            //                 sFullErrorText = aChunks.map(m => m.message.replace(/^\(\d+\)\s/, "")).join("");
            //             } else {
            //                 sFullErrorText = `[${f.barcode}] ${f.error}`;
            //             }
            //             return `❌ ${sFullErrorText}`;
            //         });

            //         // --- 4. GABUNGKAN SEMUA PESAN ---
            //         let sFinalMsg = `Proses Selesai (${aResults.length} Item)\n`;
            //         sFinalMsg += `✅ Berhasil: ${aSuccessItems.length}\n`;
            //         sFinalMsg += `❌ Gagal: ${aFailedItems.length}\n`;

            //         // Tampilkan Pesan HU jika ada
            //         if (aPesanHU.length > 0) {
            //             sFinalMsg += "\n----------------------------------------\n";
            //             sFinalMsg += aPesanHU.join("\n");
            //         }

            //         if (aDetailSuccess.length > 0) {
            //             sFinalMsg += "\n----------------------------------------\nDETAIL SUKSES:\n" + aDetailSuccess.join("\n");
            //         }
            //         if (aDetailError.length > 0) {
            //             sFinalMsg += "\n----------------------------------------\nDETAIL ERROR:\n" + aDetailError.join("\n");
            //         }

            //         MessageBox.show(sFinalMsg, {
            //             icon: aFailedItems.length > 0 ? MessageBox.Icon.WARNING : MessageBox.Icon.SUCCESS,
            //             title: "Respon Confirm Picking",
            //             contentWidth: "600px",
            //             onClose: () => {
            //                 const aCurrentTableData = oLocalModel.getProperty("/tableData");
            //                 const aRemaining = aCurrentTableData.filter(item => !aSuccessBarcodes.includes(item.Barcode));
            //                 oLocalModel.setProperty("/tableData", aRemaining);
            //                 oTable.removeSelections(true);
            //                 oMessageManager.removeAllMessages();
            //             }
            //         });
            //     }.bind(this), 1000); // Jeda ditingkatkan ke 1 detik agar sinkronisasi lebih stabil
            // });
        },

        async _createHandlingUnit() {
            const oLocalModel = oView.getModel("local");
            var oModel = this.getView().getModel("handlingUnit");
            var oListBinding = oModel.bindList("/HandlingUnit", null, null, null, {
                $$groupId: "$auto", $$updateGroupId: "$auto"
            });

            var oContext = oListBinding.create({
                "Warehouse": oLocalModel.getProperty("/warehouse"),
                "PackagingMaterial": "CARTON",
                "StorageBin": "GI-AREA-01"
            });

            oContext.created().then(function () {
                // success here
            }).catch(function (oError) {
                // error here
            });

        },

        _createWarehouseTasks() {
            var oModel = this.getView().getModel("warehouseTask");
            var sGroupId = "warehouseGroup";
            var oListBinding = oModel.bindList("/WarehouseTask", null, null, null, {
                $$groupId: sGroupId, $$updateGroupId: sGroupId
            });

            oListBinding.create({
                // object here
            });

            oModel.submitBatch(sGroupId).then(function () {
                // success here
            }).catch(function (oError) {
                // error here
            });
        },

        async _readTransferInt() {
            var oModel = this.getView().getModel("transferint");
            var oListBinding = oModel.bindList("/ZLUT_WM_C_TRANSFERINT", null, null, null, {});

            try {
                const aContexts = await oListBinding.requestContexts();

            } catch (oError) {

            }

            return aContext;
        }
    });
});