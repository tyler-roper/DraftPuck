using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DraftPuck.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class QuoteFeedItemsInChat : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "QuotedGameId",
                table: "Messages",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "QuotedLobbyEventId",
                table: "Messages",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "QuotedPlayId",
                table: "Messages",
                type: "int",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "QuotedGameId",
                table: "Messages");

            migrationBuilder.DropColumn(
                name: "QuotedLobbyEventId",
                table: "Messages");

            migrationBuilder.DropColumn(
                name: "QuotedPlayId",
                table: "Messages");
        }
    }
}
