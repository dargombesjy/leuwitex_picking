/*global QUnit*/

sap.ui.define([
	"picking/picking/controller/picking.controller"
], function (Controller) {
	"use strict";

	QUnit.module("picking Controller");

	QUnit.test("I should test the picking controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});
