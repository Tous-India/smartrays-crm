import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import mongoose from "mongoose";
import { startTestDatabase, stopTestDatabase } from "../../tests/helpers/testDb.js";
import softDeletePlugin, { ANY_DELETE_STATE } from "./softDelete.plugin.js";

/**
 * The plugin is what makes a soft-deleted Customer/User invisible to the ~150
 * existing queries that read them, without touching each one: every query
 * and aggregate gets `isDeleted: { $ne: true }` unless it already says
 * something about `isDeleted` itself.
 */

let Thing, Owner;

beforeAll(async () => {
  await startTestDatabase();

  const ownerSchema = new mongoose.Schema({ name: String });
  ownerSchema.plugin(softDeletePlugin);
  Owner = mongoose.model("SoftDeletePluginOwner", ownerSchema);

  const thingSchema = new mongoose.Schema({ name: String, ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "SoftDeletePluginOwner" } });
  thingSchema.plugin(softDeletePlugin);
  Thing = mongoose.model("SoftDeletePluginThing", thingSchema);
});

afterEach(async () => {
  await Thing.collection.deleteMany({});
  await Owner.collection.deleteMany({});
});

afterAll(async () => {
  await stopTestDatabase();
});

async function seed() {
  const live = await Thing.create({ name: "live" });
  const gone = await Thing.create({ name: "gone", isDeleted: true, deletedAt: new Date() });
  // Stored before the plugin existed: no isDeleted field at all.
  const { insertedId } = await Thing.collection.insertOne({ name: "legacy" });
  return { live, gone, legacyId: insertedId };
}

describe("softDeletePlugin", () => {
  it("adds the delete/restore fields with null/false defaults", async () => {
    const thing = await Thing.create({ name: "x" });

    expect(thing.isDeleted).toBe(false);
    expect(thing.deletedAt).toBeNull();
    expect(thing.deletedBy).toBeNull();
    expect(thing.restoredAt).toBeNull();
    expect(thing.restoredBy).toBeNull();
  });

  it("find / findOne / findById / exists / countDocuments / distinct skip deleted, keep legacy rows", async () => {
    const { gone, legacyId } = await seed();

    expect((await Thing.find()).map((t) => t.name).sort()).toEqual(["legacy", "live"]);
    expect(await Thing.findById(gone._id)).toBeNull();
    expect(await Thing.findOne({ name: "gone" })).toBeNull();
    expect(await Thing.exists({ _id: gone._id })).toBeNull();
    expect(await Thing.findById(legacyId)).not.toBeNull();
    expect(await Thing.countDocuments()).toBe(2);
    expect((await Thing.distinct("name")).sort()).toEqual(["legacy", "live"]);
  });

  it("updates never touch a deleted document", async () => {
    const { gone } = await seed();

    await Thing.updateMany({}, { $set: { name: "renamed" } });
    await Thing.updateOne({ _id: gone._id }, { $set: { name: "renamed" } });

    expect((await Thing.collection.findOne({ _id: gone._id })).name).toBe("gone");
  });

  it("a query that names isDeleted itself is left alone (deleted lists, restore, any-state lookups)", async () => {
    const { gone } = await seed();

    expect((await Thing.find({ isDeleted: true })).map((t) => t.name)).toEqual(["gone"]);
    expect(await Thing.findOne({ _id: gone._id, isDeleted: true })).not.toBeNull();
    expect(await Thing.countDocuments({ isDeleted: ANY_DELETE_STATE })).toBe(3);
  });

  it("aggregate gets a leading $match", async () => {
    await seed();

    const rows = await Thing.aggregate([{ $group: { _id: null, count: { $sum: 1 } } }]);
    expect(rows[0].count).toBe(2);

    const all = await Thing.aggregate([{ $match: { isDeleted: ANY_DELETE_STATE } }, { $count: "n" }]);
    expect(all[0].n).toBe(3);
  });

  it("populate resolves a deleted reference to null, exactly as a hard delete did", async () => {
    const liveOwner = await Owner.create({ name: "live owner" });
    const goneOwner = await Owner.create({ name: "gone owner", isDeleted: true });
    await Thing.create({ name: "a", ownerId: liveOwner._id });
    await Thing.create({ name: "b", ownerId: goneOwner._id });

    const things = await Thing.find().sort({ name: 1 }).populate("ownerId", "name");

    expect(things[0].ownerId.name).toBe("live owner");
    expect(things[1].ownerId).toBeNull();
  });
});
