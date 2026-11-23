using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KampusImece.Migrations
{
    /// <inheritdoc />
    public partial class AddCampusActivities : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AcademicTitle",
                table: "Users",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "CanOrganizeActivities",
                table: "Users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "CampusActivities",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    LocationName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    ScheduledAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    Capacity = table.Column<int>(type: "integer", nullable: true),
                    FreeMealProvided = table.Column<bool>(type: "boolean", nullable: false),
                    MealDescription = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    IsCancelled = table.Column<bool>(type: "boolean", nullable: false),
                    OrganizerId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CampusActivities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CampusActivities_Users_OrganizerId",
                        column: x => x.OrganizerId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ActivityParticipations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ActivityId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    JoinedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ActivityParticipations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ActivityParticipations_CampusActivities_ActivityId",
                        column: x => x.ActivityId,
                        principalTable: "CampusActivities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ActivityParticipations_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ActivityParticipations_ActivityId_UserId",
                table: "ActivityParticipations",
                columns: new[] { "ActivityId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ActivityParticipations_UserId",
                table: "ActivityParticipations",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_CampusActivities_OrganizerId",
                table: "CampusActivities",
                column: "OrganizerId");

            migrationBuilder.CreateIndex(
                name: "IX_CampusActivities_ScheduledAt",
                table: "CampusActivities",
                column: "ScheduledAt");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ActivityParticipations");

            migrationBuilder.DropTable(
                name: "CampusActivities");

            migrationBuilder.DropColumn(
                name: "AcademicTitle",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "CanOrganizeActivities",
                table: "Users");
        }
    }
}
